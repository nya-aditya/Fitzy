import type { Request, Response } from 'express';
import { getCurrentRecommendation } from '../services/recommendation.service.js';
import { AppError } from '../utils/AppError.js';

export async function handleGetCurrentRecommendation(
  req: Request,
  res: Response,
): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const recommendation = await getCurrentRecommendation(req.userId);
  res.status(200).json({ data: recommendation });
}
