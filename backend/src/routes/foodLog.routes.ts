import { Router } from 'express';
import { handleCreateFoodLog } from '../controllers/foodLog.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { createFoodLogSchema } from '../validators/foodLog.validator.js';

const foodLogRouter = Router();

foodLogRouter.use(requireAuth);

foodLogRouter.post('/', validate({ body: createFoodLogSchema }), handleCreateFoodLog);

export default foodLogRouter;
