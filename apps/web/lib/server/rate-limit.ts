import { HttpError } from './http';
import { prisma } from './prisma';

interface Bucket {
  count: number;
  resetAt: number;
}

const globalBuckets = globalThis as unknown as {
  ecotrackRateBuckets?: Map<string, Bucket>;
};

const buckets = (globalBuckets.ecotrackRateBuckets ??= new Map<string, Bucket>());

/**
 * In-memory sliding-window fallback (used only in non-production when no DB is attached).
 */
export function enforceRateLimitMemory(
  key: string,
  limit: number,
  windowMs: number,
): void {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    throw new HttpError(
      429,
      `Too many requests. Please try again in ${retryAfterSec} seconds.`,
    );
  }

  existing.count += 1;

  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }
}

/**
 * Distributed PostgreSQL-backed rate limiter suitable for multi-instance Vercel serverless execution.
 * Uses an atomic UPSERT on `rate_limit_buckets`. In non-production unit tests without a DB,
 * gracefully falls back to in-memory tracking.
 */
export async function enforceRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<void> {
  const now = new Date();
  const nextReset = new Date(now.getTime() + windowMs);

  try {
    const rows = await prisma.$queryRaw<Array<{ count: number; reset_at: Date }>>`
      INSERT INTO "rate_limit_buckets" ("key", "count", "reset_at")
      VALUES (${key}, 1, ${nextReset})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "rate_limit_buckets"."reset_at" <= ${now} THEN 1
          ELSE "rate_limit_buckets"."count" + 1
        END,
        "reset_at" = CASE
          WHEN "rate_limit_buckets"."reset_at" <= ${now} THEN ${nextReset}
          ELSE "rate_limit_buckets"."reset_at"
        END
      RETURNING "count", "reset_at"
    `;

    // Probabilistic cleanup of expired buckets (~2% of calls)
    if (Math.random() < 0.02) {
      prisma.$executeRaw`
        DELETE FROM "rate_limit_buckets" WHERE "reset_at" <= ${now}
      `.catch(() => undefined);
    }

    const bucket = rows[0];
    if (bucket && Number(bucket.count) > limit) {
      const resetMs = new Date(bucket.reset_at).getTime();
      const retryAfterSec = Math.max(1, Math.ceil((resetMs - now.getTime()) / 1000));
      throw new HttpError(
        429,
        `Too many requests. Please try again in ${retryAfterSec} seconds.`,
      );
    }
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (process.env.NODE_ENV === 'production') {
      throw err;
    }
    enforceRateLimitMemory(key, limit, windowMs);
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return headers.get('x-real-ip') || 'unknown';
}
