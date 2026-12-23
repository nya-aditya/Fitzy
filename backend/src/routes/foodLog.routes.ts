import { Router } from 'express';
import {
  handleCreateFoodLog,
  handleDeleteFoodLog,
  handleListFoodLogs,
} from '../controllers/foodLog.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import {
  createFoodLogSchema,
  dateQuerySchema,
  foodLogIdParamsSchema,
} from '../validators/foodLog.validator.js';

const foodLogRouter = Router();

foodLogRouter.use(requireAuth);

foodLogRouter.get('/', validate({ query: dateQuerySchema }), handleListFoodLogs);
foodLogRouter.post('/', validate({ body: createFoodLogSchema }), handleCreateFoodLog);
foodLogRouter.delete('/:id', validate({ params: foodLogIdParamsSchema }), handleDeleteFoodLog);

export default foodLogRouter;
