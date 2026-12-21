import { Router } from 'express';
import {
  handleGetExerciseById,
  handleListExercises,
} from '../controllers/exercise.controller.js';
import { validate } from '../middleware/validate.js';
import {
  exerciseIdParamsSchema,
  listExercisesQuerySchema,
} from '../validators/exercise.validator.js';

const exerciseRouter = Router();

exerciseRouter.get('/', validate({ query: listExercisesQuerySchema }), handleListExercises);
exerciseRouter.get(
  '/:id',
  validate({ params: exerciseIdParamsSchema }),
  handleGetExerciseById,
);

export default exerciseRouter;
