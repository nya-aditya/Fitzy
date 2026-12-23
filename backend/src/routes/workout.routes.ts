import { Router } from 'express';
import { handleCreateWorkout } from '../controllers/workout.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createWorkoutSchema } from '../validators/workout.validator.js';

const workoutRouter = Router();

workoutRouter.use(requireAuth);

workoutRouter.post('/', validate({ body: createWorkoutSchema }), handleCreateWorkout);

export default workoutRouter;
