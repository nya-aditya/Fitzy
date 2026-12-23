import { Router } from 'express';
import {
  handleCreateWorkout,
  handleGetWorkoutById,
  handleListWorkouts,
} from '../controllers/workout.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { dateQuerySchema } from '../validators/foodLog.validator.js';
import { createWorkoutSchema, workoutIdParamsSchema } from '../validators/workout.validator.js';

const workoutRouter = Router();

workoutRouter.use(requireAuth);

workoutRouter.get('/', validate({ query: dateQuerySchema }), handleListWorkouts);
workoutRouter.post('/', validate({ body: createWorkoutSchema }), handleCreateWorkout);
workoutRouter.get('/:id', validate({ params: workoutIdParamsSchema }), handleGetWorkoutById);

export default workoutRouter;
