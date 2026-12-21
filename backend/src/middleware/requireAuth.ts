import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Verifies the Bearer JWT from the Authorization header and attaches `req.userId`.
 * Does not query PostgreSQL; downstream services fetch user records when needed.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;

  if (!header) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authorization header is required'));
    return;
  }

  const parts = header.trim().split(' ');
  const scheme = parts[0];
  const token = parts[1];

  if (parts.length !== 2 || scheme !== 'Bearer' || !token) {
    next(
      new AppError(
        401,
        'UNAUTHORIZED',
        'Authorization header must follow format: Bearer <token>',
      ),
    );
    return;
  }

  const payload = verifyAccessToken(token);
  req.userId = payload.userId;
  next();
}
