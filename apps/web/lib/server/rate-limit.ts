import { HttpError } from './http';

interface Bucket {
  count: number;
  resetAt: number;
}

const globalBuckets = globalThis as unknown as {
  ecotrackRateBuckets?: Map<string, Bucket>;
};

const buckets = (globalBuckets.ecotrackRateBuckets ??= new Map<string, Bucket>());

/**
 * Sliding-window in-memory rate limiter for auth endpoints.
 * Returns remaining attempts or throws 429 Too Many Requests.
 */
export function enforceRateLimit(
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

  // Periodic cleanup to keep memory bounded
  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return headers.get('x-real-ip') || 'unknown';
}
