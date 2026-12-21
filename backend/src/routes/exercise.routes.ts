import { Router } from 'express';
import { handleListExercises } from '../controllers/exercise.controller.js';
import { validate } from '../middleware/validate.js';
import { listExercisesQuerySchema } from '../validators/exercise.validator.js';

const exerciseRouter = Router();

exerciseRouter.get('/', validate({ query: listExercisesQuerySchema }), handleListExercises);

export default exerciseRouter;
