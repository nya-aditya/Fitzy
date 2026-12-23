import type { Request, Response } from 'express';
import { getDailyStatsByDate } from '../services/dailyStats.service.js';
import { AppError } from '../utils/AppError.js';
import type { DateQuery } from '../validators/foodLog.validator.js';

export async function handleGetDailyStats(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const query = res.locals.validated.query as DateQuery;
  const stats = await getDailyStatsByDate(req.userId, query.date);
  res.status(200).json({ data: stats });
}
