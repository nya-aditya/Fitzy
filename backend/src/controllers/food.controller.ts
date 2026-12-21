import type { Request, Response } from 'express';
import { getFoodById, listFoods } from '../services/food.service.js';
import type { FoodIdParams, ListFoodsQuery } from '../validators/food.validator.js';

/**
 * Controller stays thin: reads validated query params from res.locals.validated
 * (Express 5 makes req.query read-only) and returns a consistent JSON envelope.
 */
export async function handleListFoods(_req: Request, res: Response): Promise<void> {
  const query = (res.locals.validated?.query ?? {}) as ListFoodsQuery;
  const foods = await listFoods(query);

  res.status(200).json({
    data: foods,
    meta: {
      count: foods.length,
    },
  });
}

export async function handleGetFoodById(_req: Request, res: Response): Promise<void> {
  const params = res.locals.validated.params as FoodIdParams;
  const food = await getFoodById(params.id);

  res.status(200).json({ data: food });
}
