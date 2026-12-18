import { StorageProvider } from '@prisma/client';
import { createHash, randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { HttpError } from './http';
import { prisma } from './prisma';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface StorageConfigStatus {
  provider: 'cloudinary' | 'local' | 'unconfigured';
  configured: boolean;
  reason?: string;
}

function hasValidCloudinaryCreds(): {
  valid: boolean;
  cloudName?: string;
  apiKey?: string;
  apiSecret?: string;
} {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  const valid = Boolean(
    cloudName &&
      apiKey &&
      apiSecret &&
      !cloudName.startsWith('replace_with_') &&
      !apiKey.startsWith('replace_with_') &&
      !apiSecret.startsWith('replace_with_'),
  );
  return { valid, cloudName, apiKey, apiSecret };
}

export function getStorageConfigStatus(): StorageConfigStatus {
  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  const configuredProvider = (process.env.STORAGE_PROVIDER || (isProd ? 'cloudinary' : 'local'))
    .trim()
    .toLowerCase();
  const cloudinary = hasValidCloudinaryCreds();

  if (configuredProvider === 'local') {
    if (isProd) {
      return {
        provider: 'unconfigured',
        configured: false,
        reason: 'STORAGE_PROVIDER=local is disallowed in production. Configure STORAGE_PROVIDER=cloudinary and Cloudinary credentials.',
      };
    }
    return { provider: 'local', configured: true };
  }

  if (configuredProvider === 'cloudinary') {
    if (!cloudinary.valid) {
      return {
        provider: 'unconfigured',
        configured: false,
        reason: 'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be set when STORAGE_PROVIDER=cloudinary.',
      };
    }
    return { provider: 'cloudinary', configured: true };
  }

  return {
    provider: 'unconfigured',
    configured: false,
    reason: `Unsupported STORAGE_PROVIDER "${configuredProvider}" in web runtime. Use "cloudinary" in production.`,
  };
}

function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export async function uploadManagedImage(
  file: File,
  ownerId: string,
  purpose: string,
) {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new HttpError(400, 'Unsupported file type. Allowed formats: JPEG, PNG, WebP');
  }
  const maxBytes = Number(process.env.MAX_UPLOAD_SIZE_BYTES || 5 * 1024 * 1024);
  if (file.size > maxBytes) {
    throw new HttpError(400, `File exceeds maximum size of ${Math.round(maxBytes / 1024 / 1024)}MB`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!validateMagicBytes(buffer, file.type)) {
    throw new HttpError(400, 'File contents do not match a valid image signature');
  }

  const storageStatus = getStorageConfigStatus();
  if (!storageStatus.configured) {
    throw new HttpError(
      503,
      storageStatus.reason ||
        'Managed object storage (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) is required.',
    );
  }

  const cloudinary = hasValidCloudinaryCreds();
  const fileId = randomUUID();

  // 1. Cloudinary managed object storage (required for Vercel serverless)
  if (storageStatus.provider === 'cloudinary' && cloudinary.valid) {
    const cloudName = cloudinary.cloudName!;
    const apiKey = cloudinary.apiKey!;
    const apiSecret = cloudinary.apiSecret!;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `ecotrack/${purpose.toLowerCase()}`;
    const signatureBase = `folder=${folder}&public_id=${fileId}&timestamp=${timestamp}${apiSecret}`;
    const signature = createHash('sha1').update(signatureBase).digest('hex');

    const form = new FormData();
    form.append('file', new Blob([buffer], { type: file.type }), file.name || `${fileId}.jpg`);
    form.append('api_key', apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('public_id', fileId);
    form.append('signature', signature);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      throw new HttpError(502, 'Cloudinary image upload failed');
    }
    const uploaded = (await res.json()) as { secure_url: string; public_id: string };

    const media = await prisma.mediaFile.create({
      data: {
        id: fileId,
        ownerId,
        storageProvider: StorageProvider.CLOUDINARY,
        storageKey: uploaded.public_id,
        url: uploaded.secure_url,
        mimeType: file.type,
        sizeBytes: file.size,
        purpose: purpose || 'GENERAL',
      },
    });
    return media;
  }

  // 2. Reject ephemeral local filesystem in Vercel production so uploads never silently vanish
  if (process.env.VERCEL === '1' || process.env.NODE_ENV === 'production') {
    throw new HttpError(
      503,
      'Managed object storage (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) is required in production.',
    );
  }

  // 3. Local dev disk fallback
  const uploadDir = path.resolve(process.cwd(), process.env.LOCAL_UPLOAD_DIR || './uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const storageKey = `${fileId}.${ext}`;
  await fs.promises.writeFile(path.join(uploadDir, storageKey), buffer);

  return prisma.mediaFile.create({
    data: {
      id: fileId,
      ownerId,
      storageProvider: StorageProvider.LOCAL,
      storageKey,
      url: `/api/v1/uploads/${fileId}`,
      mimeType: file.type,
      sizeBytes: file.size,
      purpose: purpose || 'GENERAL',
    },
  });
}
