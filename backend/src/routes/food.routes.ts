import { Router } from 'express';
import { handleGetFoodById, handleListFoods } from '../controllers/food.controller.js';
import { validate } from '../middleware/validate.js';
import { foodIdParamsSchema, listFoodsQuerySchema } from '../validators/food.validator.js';

const foodRouter = Router();

foodRouter.get('/', validate({ query: listFoodsQuerySchema }), handleListFoods);
foodRouter.get('/:id', validate({ params: foodIdParamsSchema }), handleGetFoodById);

export default foodRouter;
