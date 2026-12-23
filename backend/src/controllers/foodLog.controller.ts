import type { Request, Response } from 'express';
import {
  createFoodLog,
  deleteFoodLog,
  listFoodLogsByDate,
} from '../services/foodLog.service.js';
import { AppError } from '../utils/AppError.js';
import type {
  CreateFoodLogInput,
  DateQuery,
  FoodLogIdParams,
} from '../validators/foodLog.validator.js';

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

export async function handleDeleteFoodLog(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const params = res.locals.validated.params as FoodLogIdParams;
  const deleted = await deleteFoodLog(req.userId, params.id);
  res.status(200).json({ data: deleted });
}
