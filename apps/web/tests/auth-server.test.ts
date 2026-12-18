// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/server/password';
import { enforceRateLimit } from '@/lib/server/rate-limit';
import { signAccessToken, verifyAccessToken, hashOpaqueToken } from '@/lib/server/auth';
import { UserRole } from '@prisma/client';

describe('Server Auth, Password Hashing & Rate Limiter', () => {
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

  it('enforces sliding-window rate limits with 429 error', () => {
    const key = `test-limit-${Date.now()}`;
    enforceRateLimit(key, 2, 60000);
    enforceRateLimit(key, 2, 60000);
    expect(() => enforceRateLimit(key, 2, 60000)).toThrow(/Too many requests/i);
  });
});
