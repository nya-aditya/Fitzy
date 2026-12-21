import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

export interface AccessTokenPayload {
  userId: string;
}

/**
 * Signs a minimal JWT containing only the user ID in the standard `sub` claim.
 * Default V1 expiration is configured via JWT_EXPIRES_IN (7d).
 */
export function signAccessToken(userId: string): string {
  const options: SignOptions = {
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN as NonNullable<SignOptions['expiresIn']>,
  };

  return jwt.sign({}, env.JWT_SECRET, options);
}

/**
 * Verifies signature, expiration, and presence of a valid string `sub` claim.
 * Maps library errors to client-safe 401 AppError instances without leaking internals.
 */
export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);

    if (
      typeof decoded !== 'object' ||
      decoded === null ||
      typeof decoded.sub !== 'string' ||
      decoded.sub.trim().length === 0
    ) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token');
    }

    return { userId: decoded.sub };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }

    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Authentication token has expired');
    }

    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token');
  }
}
