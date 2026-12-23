import type { Request, Response } from 'express';
import { createFoodLog } from '../services/foodLog.service.js';
import { AppError } from '../utils/AppError.js';
import type { CreateFoodLogInput } from '../validators/foodLog.validator.js';

export async function handleCreateFoodLog(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const body = res.locals.validated.body as CreateFoodLogInput;
  const foodLog = await createFoodLog(req.userId, body);
  res.status(201).json({ data: foodLog });
}
