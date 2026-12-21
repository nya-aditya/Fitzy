import { Router } from 'express';
import { handleListFoods } from '../controllers/food.controller.js';
import { validate } from '../middleware/validate.js';
import { listFoodsQuerySchema } from '../validators/food.validator.js';

const foodRouter = Router();

foodRouter.get('/', validate({ query: listFoodsQuerySchema }), handleListFoods);

export default foodRouter;
