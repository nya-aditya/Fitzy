import { Router } from 'express';
import {
  handleCreateGoal,
  handleGetActiveGoal,
  handleListGoals,
} from '../controllers/goal.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createGoalSchema } from '../validators/goal.validator.js';

const goalRouter = Router();

goalRouter.use(requireAuth);

goalRouter.get('/', handleListGoals);
goalRouter.get('/active', handleGetActiveGoal);
goalRouter.post('/', validate({ body: createGoalSchema }), handleCreateGoal);

export default goalRouter;
