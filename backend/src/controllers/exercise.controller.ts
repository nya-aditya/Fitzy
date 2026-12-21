import type { Request, Response } from 'express';
import { listExercises } from '../services/exercise.service.js';
import type { ListExercisesQuery } from '../validators/exercise.validator.js';

export async function handleListExercises(_req: Request, res: Response): Promise<void> {
  const query = (res.locals.validated?.query ?? {}) as ListExercisesQuery;
  const exercises = await listExercises(query);

  res.status(200).json({
    data: exercises,
    meta: {
      count: exercises.length,
    },
  });
}
