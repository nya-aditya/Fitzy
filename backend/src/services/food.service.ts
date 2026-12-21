import { requirePrisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import type { ListFoodsQuery } from '../validators/food.validator.js';

const foodSelect = {
  id: true,
  name: true,
  category: true,
  servingSize: true,
  servingUnit: true,
  calories: true,
  proteinG: true,
  carbsG: true,
  fatG: true,
  fiberG: true,
  estimatedCostInr: true,
  dietType: true,
  source: true,
  provider: true,
  providerFoodId: true,
} satisfies Prisma.FoodSelect;

/**
 * Queries foods directly in PostgreSQL using AND semantics across all active filters.
 */
export async function listFoods(filters: ListFoodsQuery) {
  const prisma = requirePrisma();

  const where: Prisma.FoodWhereInput = {};

  if (filters.search !== undefined) {
    where.name = { contains: filters.search, mode: 'insensitive' };
  }

  if (filters.category !== undefined) {
    where.category = { equals: filters.category, mode: 'insensitive' };
  }

  if (filters.dietType !== undefined) {
    where.dietType = filters.dietType;
  }

  if (filters.maxCostInr !== undefined) {
    where.estimatedCostInr = { lte: filters.maxCostInr };
  }

  return prisma.food.findMany({
    where,
    select: foodSelect,
    orderBy: { name: 'asc' },
  });
}

/**
 * Fetches a single food by UUID or throws a 404 AppError.
 */
export async function getFoodById(id: string) {
  const prisma = requirePrisma();

  const food = await prisma.food.findUnique({
    where: { id },
    select: foodSelect,
  });

  if (!food) {
    throw new AppError(404, 'FOOD_NOT_FOUND', `Food ${id} not found`);
  }

  return food;
}
