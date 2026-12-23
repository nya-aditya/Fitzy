import { requirePrisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import {
  DEFAULT_TIMEZONE,
  formatDateInTimeZone,
  formatDateOnly,
  parseDateOnly,
  roundTo2,
} from '../utils/date.js';
import type { CreateFoodLogInput } from '../validators/foodLog.validator.js';
import { addFoodLogToDailyStats, removeFoodLogFromDailyStats } from './dailyStats.service.js';

const foodLogSelect = {
  id: true,
  foodId: true,
  mealType: true,
  quantity: true,
  consumedAt: true,
  loggedDate: true,
  foodNameSnapshot: true,
  servingUnitSnapshot: true,
  caloriesSnapshot: true,
  proteinGSnapshot: true,
  carbsGSnapshot: true,
  fatGSnapshot: true,
  fiberGSnapshot: true,
  costInrSnapshot: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.FoodLogSelect;

type SelectedFoodLog = Prisma.FoodLogGetPayload<{ select: typeof foodLogSelect }>;

export interface FoodLogResponse {
  id: string;
  foodId: string | null;
  mealType: SelectedFoodLog['mealType'];
  quantity: number;
  consumedAt: Date;
  loggedDate: string;
  foodNameSnapshot: string;
  servingUnitSnapshot: string;
  caloriesSnapshot: number;
  proteinGSnapshot: number;
  carbsGSnapshot: number;
  fatGSnapshot: number;
  fiberGSnapshot: number | null;
  costInrSnapshot: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export function serializeFoodLog(log: SelectedFoodLog): FoodLogResponse {
  return {
    ...log,
    loggedDate: formatDateOnly(log.loggedDate),
  };
}

/**
 * Logs a food entry for the authenticated user and atomically updates DailyStats.
 * Nutrition and cost are snapshotted at log time so later catalog edits never
 * rewrite historical FoodLog entries.
 */
export async function createFoodLog(
  userId: string,
  input: CreateFoodLogInput,
): Promise<FoodLogResponse> {
  const prisma = requirePrisma();

  const [food, profile] = await Promise.all([
    prisma.food.findUnique({
      where: { id: input.foodId },
      select: {
        id: true,
        name: true,
        servingUnit: true,
        calories: true,
        proteinG: true,
        carbsG: true,
        fatG: true,
        fiberG: true,
        estimatedCostInr: true,
      },
    }),
    prisma.profile.findUnique({
      where: { userId },
      select: { timezone: true },
    }),
  ]);

  if (!food) {
    throw new AppError(404, 'FOOD_NOT_FOUND', `Food ${input.foodId} not found`);
  }

  const consumedAt = input.consumedAt ?? new Date();
  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const loggedDate = parseDateOnly(formatDateInTimeZone(consumedAt, timezone));

  const calories = roundTo2(food.calories * input.quantity);
  const proteinG = roundTo2(food.proteinG * input.quantity);
  const carbsG = roundTo2(food.carbsG * input.quantity);
  const fatG = roundTo2(food.fatG * input.quantity);
  const fiberG = food.fiberG !== null ? roundTo2(food.fiberG * input.quantity) : null;
  const costInr =
    food.estimatedCostInr !== null ? roundTo2(food.estimatedCostInr * input.quantity) : null;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const foodLog = await tx.foodLog.create({
        data: {
          userId,
          foodId: food.id,
          mealType: input.mealType,
          quantity: input.quantity,
          consumedAt,
          loggedDate,
          foodNameSnapshot: food.name,
          servingUnitSnapshot: food.servingUnit,
          caloriesSnapshot: calories,
          proteinGSnapshot: proteinG,
          carbsGSnapshot: carbsG,
          fatGSnapshot: fatG,
          fiberGSnapshot: fiberG,
          costInrSnapshot: costInr,
        },
        select: foodLogSelect,
      });

      await addFoodLogToDailyStats(tx, userId, loggedDate, {
        calories,
        proteinG,
        carbsG,
        fatG,
      });

      return foodLog;
    });

    return serializeFoodLog(created);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists');
    }
    throw err;
  }
}

/**
 * Lists all food logs for the authenticated user on the requested calendar date,
 * ordered most-recent first.
 */
export async function listFoodLogsByDate(
  userId: string,
  dateStr: string,
): Promise<FoodLogResponse[]> {
  const prisma = requirePrisma();
  const loggedDate = parseDateOnly(dateStr);

  const logs = await prisma.foodLog.findMany({
    where: { userId, loggedDate },
    select: foodLogSelect,
    orderBy: [{ consumedAt: 'desc' }, { createdAt: 'desc' }],
  });

  return logs.map(serializeFoodLog);
}

/**
 * Atomically deletes a FoodLog owned by the authenticated user and decrements
 * DailyStats for that date. Uses deleteMany count check so concurrent duplicate
 * deletes cannot decrement DailyStats twice.
 */
export async function deleteFoodLog(userId: string, id: string): Promise<{ id: string }> {
  const prisma = requirePrisma();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.foodLog.findFirst({
      where: { id, userId },
      select: {
        id: true,
        loggedDate: true,
        caloriesSnapshot: true,
        proteinGSnapshot: true,
        carbsGSnapshot: true,
        fatGSnapshot: true,
      },
    });

    if (!existing) {
      throw new AppError(404, 'FOOD_LOG_NOT_FOUND', `FoodLog ${id} not found`);
    }

    const deleted = await tx.foodLog.deleteMany({
      where: { id, userId },
    });

    if (deleted.count === 0) {
      throw new AppError(404, 'FOOD_LOG_NOT_FOUND', `FoodLog ${id} not found`);
    }

    await removeFoodLogFromDailyStats(tx, userId, existing.loggedDate, {
      calories: existing.caloriesSnapshot,
      proteinG: existing.proteinGSnapshot,
      carbsG: existing.carbsGSnapshot,
      fatG: existing.fatGSnapshot,
    });

    return { id: existing.id };
  });
}
