import { Router } from 'express';
import { handleCreateWorkout, handleListWorkouts } from '../controllers/workout.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { dateQuerySchema } from '../validators/foodLog.validator.js';
import { createWorkoutSchema } from '../validators/workout.validator.js';

const workoutRouter = Router();

workoutRouter.use(requireAuth);

workoutRouter.get('/', validate({ query: dateQuerySchema }), handleListWorkouts);
workoutRouter.post('/', validate({ body: createWorkoutSchema }), handleCreateWorkout);

export default workoutRouter;
