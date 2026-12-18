// @vitest-environment node
import { afterEach, describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/server/password';
import { enforceRateLimit, enforceRateLimitMemory } from '@/lib/server/rate-limit';
import { signAccessToken, verifyAccessToken, hashOpaqueToken, shouldUseSecureCookies } from '@/lib/server/auth';
import { getStorageConfigStatus } from '@/lib/server/storage';
import { isEmailVerificationRequired } from '@/lib/server/email';
import { UserRole } from '@prisma/client';

describe('Server Auth, Password Hashing, Storage, Email & Rate Limiter', () => {
  const envBackup = { ...process.env };

  afterEach(() => {
    process.env = { ...envBackup };
  });

  it('hashes and verifies scrypt passwords securely', async () => {
    const hash = await hashPassword('EcoStrong!2026');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword(hash, 'EcoStrong!2026')).toBe(true);
    expect(await verifyPassword(hash, 'WrongPassword')).toBe(false);
    expect(await verifyPassword('invalid-format', 'EcoStrong!2026')).toBe(false);
  });

  it('signs and verifies JWT access tokens with AUTH_SECRET', async () => {
    process.env.AUTH_SECRET = 'test_secret_64_chars_for_vitest_unit_verification_only_123456';
    const token = await signAccessToken({
      sub: 'user-123',
      email: 'test@ecotrack.io',
      role: UserRole.INSTITUTION_ADMIN,
    });
    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe('user-123');
    expect(payload.role).toBe(UserRole.INSTITUTION_ADMIN);
  });

  it('produces deterministic SHA-256 opaque token hashes', () => {
    const h1 = hashOpaqueToken('abc123');
    const h2 = hashOpaqueToken('abc123');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it('enforces sliding-window rate limits in memory and async store with 429 error', async () => {
    const memKey = `test-mem-limit-${Date.now()}`;
    enforceRateLimitMemory(memKey, 2, 60000);
    enforceRateLimitMemory(memKey, 2, 60000);
    expect(() => enforceRateLimitMemory(memKey, 2, 60000)).toThrow(/Too many requests/i);

    const dbKey = `test-async-limit-${Date.now()}-${Math.random()}`;
    await enforceRateLimit(dbKey, 2, 60000);
    await enforceRateLimit(dbKey, 2, 60000);
    await expect(enforceRateLimit(dbKey, 2, 60000)).rejects.toThrow(/Too many requests/i);
  });

  it('rejects local storage and missing Cloudinary config in production', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.STORAGE_PROVIDER = 'local';
    expect(getStorageConfigStatus()).toMatchObject({
      provider: 'unconfigured',
      configured: false,
    });

    process.env.STORAGE_PROVIDER = 'cloudinary';
    delete process.env.CLOUDINARY_CLOUD_NAME;
    expect(getStorageConfigStatus().configured).toBe(false);

    process.env.CLOUDINARY_CLOUD_NAME = 'demo-cloud';
    process.env.CLOUDINARY_API_KEY = '12345';
    process.env.CLOUDINARY_API_SECRET = 'secret123';
    expect(getStorageConfigStatus()).toEqual({
      provider: 'cloudinary',
      configured: true,
    });
  });

  it('refuses REQUIRE_EMAIL_VERIFICATION=true in production without RESEND_API_KEY', () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    delete process.env.RESEND_API_KEY;
    expect(() => isEmailVerificationRequired()).toThrow(/RESEND_API_KEY/i);
  });

  it('computes Secure cookies cleanly for HTTPS proxies and production default', () => {
    delete process.env.COOKIE_SECURE;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(shouldUseSecureCookies()).toBe(true);
    process.env.COOKIE_SECURE = 'false';
    expect(shouldUseSecureCookies()).toBe(false);
  });
});
