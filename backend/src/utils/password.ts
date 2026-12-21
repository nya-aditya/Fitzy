import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const ALGORITHM = 'scrypt';
const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const HEX_PATTERN = /^[0-9a-f]+$/i;

function deriveKey(password: string, saltHex: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, saltHex, KEY_LENGTH, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(derivedKey);
    });
  });
}

/**
 * Hashes a plaintext password using scrypt and a random per-password salt.
 * Output format: `scrypt$<saltHex>$<derivedKeyHex>`.
 */
export async function hashPassword(password: string): Promise<string> {
  const saltHex = randomBytes(SALT_BYTES).toString('hex');
  const derivedKey = await deriveKey(password, saltHex);
  return `${ALGORITHM}$${saltHex}$${derivedKey.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 * Safely returns false for wrong passwords or malformed stored hashes.
 */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3) {
    return false;
  }

  const [algorithm, saltHex, expectedHex] = parts;
  if (
    algorithm !== ALGORITHM ||
    !saltHex ||
    !expectedHex ||
    saltHex.length !== SALT_BYTES * 2 ||
    expectedHex.length !== KEY_LENGTH * 2 ||
    !HEX_PATTERN.test(saltHex) ||
    !HEX_PATTERN.test(expectedHex)
  ) {
    return false;
  }

  const derivedKey = await deriveKey(password, saltHex);
  const expectedKey = Buffer.from(expectedHex, 'hex');

  if (derivedKey.length !== expectedKey.length) {
    return false;
  }

  return timingSafeEqual(derivedKey, expectedKey);
}
