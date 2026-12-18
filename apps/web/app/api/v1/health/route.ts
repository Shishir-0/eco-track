import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { getStorageConfigStatus } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

export async function GET() {
  let database = 'down';
  let postgis = 'unavailable';

  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'up';
    const ext = await prisma.$queryRaw<Array<{ extname: string }>>`
      SELECT extname FROM pg_extension WHERE extname = 'postgis'
    `;
    if (ext.length > 0) postgis = 'up';
  } catch {
    database = 'down';
  }

  const storage = getStorageConfigStatus();

  return NextResponse.json({
    status: database === 'up' ? 'ok' : 'degraded',
    runtime: 'vercel-nextjs-serverless',
    timestamp: new Date().toISOString(),
    services: {
      database,
      postgis,
      storageProvider: storage.provider,
      storageConfigured: storage.configured,
    },
  });
}
