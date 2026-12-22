import type { Request, Response } from 'express';
import {
  createGoal,
  getActiveGoalByUserId,
  listGoalsByUserId,
} from '../services/goal.service.js';
import { AppError } from '../utils/AppError.js';
import type { CreateGoalInput } from '../validators/goal.validator.js';

export async function handleListGoals(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const goals = await listGoalsByUserId(req.userId);
  res.status(200).json({
    data: goals,
    meta: {
      count: goals.length,
    },
  });
}

export async function handleGetActiveGoal(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const goal = await getActiveGoalByUserId(req.userId);
  res.status(200).json({ data: goal });
}

export async function handleCreateGoal(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const body = res.locals.validated.body as CreateGoalInput;
  const goal = await createGoal(req.userId, body);
  res.status(201).json({ data: goal });
}
