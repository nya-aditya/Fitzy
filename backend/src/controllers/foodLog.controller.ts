import type { Request, Response } from 'express';
import { createFoodLog, listFoodLogsByDate } from '../services/foodLog.service.js';
import { AppError } from '../utils/AppError.js';
import type { CreateFoodLogInput, DateQuery } from '../validators/foodLog.validator.js';

export async function handleCreateFoodLog(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const body = res.locals.validated.body as CreateFoodLogInput;
  const foodLog = await createFoodLog(req.userId, body);
  res.status(201).json({ data: foodLog });
}

export async function handleListFoodLogs(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const query = res.locals.validated.query as DateQuery;
  const logs = await listFoodLogsByDate(req.userId, query.date);

  res.status(200).json({
    data: logs,
    meta: {
      count: logs.length,
    },
  });
}
