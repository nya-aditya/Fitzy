import type { Request, Response } from 'express';
import { createWorkout, listWorkoutsByDate } from '../services/workout.service.js';
import { AppError } from '../utils/AppError.js';
import type { DateQuery } from '../validators/foodLog.validator.js';
import type { CreateWorkoutInput } from '../validators/workout.validator.js';

export async function handleCreateWorkout(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const body = res.locals.validated.body as CreateWorkoutInput;
  const workout = await createWorkout(req.userId, body);
  res.status(201).json({ data: workout });
}

export async function handleListWorkouts(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const query = res.locals.validated.query as DateQuery;
  const workouts = await listWorkoutsByDate(req.userId, query.date);

  res.status(200).json({
    data: workouts,
    meta: {
      count: workouts.length,
    },
  });
}
