import type { Request, Response } from 'express';
import { createWorkout } from '../services/workout.service.js';
import { AppError } from '../utils/AppError.js';
import type { CreateWorkoutInput } from '../validators/workout.validator.js';

export async function handleCreateWorkout(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const body = res.locals.validated.body as CreateWorkoutInput;
  const workout = await createWorkout(req.userId, body);
  res.status(201).json({ data: workout });
}
