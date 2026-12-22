import type { Request, Response } from 'express';
import { getProfileByUserId, upsertProfile } from '../services/profile.service.js';
import { AppError } from '../utils/AppError.js';
import type { UpsertProfileInput } from '../validators/profile.validator.js';

export async function handleGetProfile(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const profile = await getProfileByUserId(req.userId);
  res.status(200).json({ data: profile });
}

export async function handleUpsertProfile(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const body = res.locals.validated.body as UpsertProfileInput;
  const profile = await upsertProfile(req.userId, body);
  res.status(200).json({ data: profile });
}
