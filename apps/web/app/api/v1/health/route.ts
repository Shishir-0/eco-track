import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';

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

  return NextResponse.json({
    status: database === 'up' ? 'ok' : 'degraded',
    runtime: 'vercel-nextjs-serverless',
    timestamp: new Date().toISOString(),
    services: {
      database,
      postgis,
      storageProvider: process.env.STORAGE_PROVIDER || 'local',
    },
  });
}
