import type { Request, Response } from 'express';
import {
  addWorkoutSet,
  completeWorkout,
  createWorkout,
  deleteWorkout,
  getWorkoutById,
  listWorkoutsByDate,
} from '../services/workout.service.js';
import { AppError } from '../utils/AppError.js';
import type { DateQuery } from '../validators/foodLog.validator.js';
import type {
  CompleteWorkoutInput,
  CreateWorkoutInput,
  CreateWorkoutSetInput,
  WorkoutIdParams,
} from '../validators/workout.validator.js';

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

export async function handleGetWorkoutById(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const params = res.locals.validated.params as WorkoutIdParams;
  const workout = await getWorkoutById(req.userId, params.id);
  res.status(200).json({ data: workout });
}

export async function handleAddWorkoutSet(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const params = res.locals.validated.params as WorkoutIdParams;
  const body = res.locals.validated.body as CreateWorkoutSetInput;
  const workoutSet = await addWorkoutSet(req.userId, params.id, body);
  res.status(201).json({ data: workoutSet });
}

export async function handleDeleteWorkout(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const params = res.locals.validated.params as WorkoutIdParams;
  const deleted = await deleteWorkout(req.userId, params.id);
  res.status(200).json({ data: deleted });
}

export async function handleCompleteWorkout(req: Request, res: Response): Promise<void> {
  if (!req.userId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
  }

  const params = res.locals.validated.params as WorkoutIdParams;
  const body = res.locals.validated.body as CompleteWorkoutInput;
  const workout = await completeWorkout(req.userId, params.id, body);
  res.status(200).json({ data: workout });
}
