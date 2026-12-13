import { randomBytes, scrypt, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(storedHash: string, password: string): Promise<boolean> {
  if (storedHash.startsWith('scrypt$')) {
    const [, salt, hexKey] = storedHash.split('$');
    if (!salt || !hexKey) return false;
    const derived = (await scryptAsync(password, salt, 64)) as Buffer;
    const keyBuffer = Buffer.from(hexKey, 'hex');
    if (derived.length !== keyBuffer.length) return false;
    return timingSafeEqual(derived, keyBuffer);
  }

  return false;
}
