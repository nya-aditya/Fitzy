import { Router } from 'express';
import {
  handleAddWorkoutSet,
  handleCompleteWorkout,
  handleCreateWorkout,
  handleDeleteWorkout,
  handleGetWorkoutById,
  handleListWorkouts,
} from '../controllers/workout.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { dateQuerySchema } from '../validators/foodLog.validator.js';
import {
  completeWorkoutSchema,
  createWorkoutSchema,
  createWorkoutSetSchema,
  workoutIdParamsSchema,
} from '../validators/workout.validator.js';

const workoutRouter = Router();

workoutRouter.use(requireAuth);

workoutRouter.get('/', validate({ query: dateQuerySchema }), handleListWorkouts);
workoutRouter.post('/', validate({ body: createWorkoutSchema }), handleCreateWorkout);
workoutRouter.get('/:id', validate({ params: workoutIdParamsSchema }), handleGetWorkoutById);
workoutRouter.post(
  '/:id/sets',
  validate({ params: workoutIdParamsSchema, body: createWorkoutSetSchema }),
  handleAddWorkoutSet,
);
workoutRouter.patch(
  '/:id/complete',
  validate({ params: workoutIdParamsSchema, body: completeWorkoutSchema }),
  handleCompleteWorkout,
);
workoutRouter.delete('/:id', validate({ params: workoutIdParamsSchema }), handleDeleteWorkout);

export default workoutRouter;
