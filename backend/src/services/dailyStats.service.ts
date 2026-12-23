import { requirePrisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { parseDateOnly, roundTo2 } from '../utils/date.js';

export interface MacroDelta {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/**
 * Adds a FoodLog's snapshot nutrition into the user's DailyStats row for that date.
 * Must run inside the same Prisma transaction as FoodLog creation.
 * Uses the unique (userId, date) constraint to avoid duplicate rows.
 */
export async function addFoodLogToDailyStats(
  tx: Prisma.TransactionClient,
  userId: string,
  date: Date,
  delta: MacroDelta,
): Promise<void> {
  const existing = await tx.dailyStats.findUnique({
    where: {
      userId_date: { userId, date },
    },
    select: {
      caloriesConsumed: true,
      proteinConsumedG: true,
      carbsConsumedG: true,
      fatConsumedG: true,
    },
  });

  if (!existing) {
    await tx.dailyStats.create({
      data: {
        userId,
        date,
        caloriesConsumed: roundTo2(delta.calories),
        proteinConsumedG: roundTo2(delta.proteinG),
        carbsConsumedG: roundTo2(delta.carbsG),
        fatConsumedG: roundTo2(delta.fatG),
      },
    });
    return;
  }

  await tx.dailyStats.update({
    where: {
      userId_date: { userId, date },
    },
    data: {
      caloriesConsumed: roundTo2(existing.caloriesConsumed + delta.calories),
      proteinConsumedG: roundTo2(existing.proteinConsumedG + delta.proteinG),
      carbsConsumedG: roundTo2(existing.carbsConsumedG + delta.carbsG),
      fatConsumedG: roundTo2(existing.fatConsumedG + delta.fatG),
    },
  });
}

/**
 * Subtracts a deleted FoodLog's snapshot nutrition from DailyStats for that date.
 * Clamps totals at 0 so floating-point drift never produces negative values.
 * Must run inside the same Prisma transaction as FoodLog deletion.
 */
export async function removeFoodLogFromDailyStats(
  tx: Prisma.TransactionClient,
  userId: string,
  date: Date,
  delta: MacroDelta,
): Promise<void> {
  const existing = await tx.dailyStats.findUnique({
    where: {
      userId_date: { userId, date },
    },
    select: {
      caloriesConsumed: true,
      proteinConsumedG: true,
      carbsConsumedG: true,
      fatConsumedG: true,
    },
  });

  if (!existing) {
    return;
  }

  await tx.dailyStats.update({
    where: {
      userId_date: { userId, date },
    },
    data: {
      caloriesConsumed: Math.max(0, roundTo2(existing.caloriesConsumed - delta.calories)),
      proteinConsumedG: Math.max(0, roundTo2(existing.proteinConsumedG - delta.proteinG)),
      carbsConsumedG: Math.max(0, roundTo2(existing.carbsConsumedG - delta.carbsG)),
      fatConsumedG: Math.max(0, roundTo2(existing.fatConsumedG - delta.fatG)),
    },
  });
}

export interface DailyStatsSummaryResponse {
  date: string;
  totals: {
    caloriesConsumed: number;
    proteinConsumedG: number;
    carbsConsumedG: number;
    fatConsumedG: number;
    costConsumedInr: number;
    waterConsumedMl: number;
    workoutCompleted: boolean;
  };
  activeGoal: {
    id: string;
    goalType: string;
    targetCalories: number;
    targetProteinG: number;
    targetCarbsG: number;
    targetFatG: number;
  } | null;
  dailyFoodBudgetInr: number | null;
  remaining: {
    calories: number | null;
    proteinG: number | null;
    carbsG: number | null;
    fatG: number | null;
    budgetInr: number | null;
  };
}

/**
 * Returns the authenticated user's daily nutrition totals, active goal, budget,
 * and derived remaining values. Daily spend is aggregated from FoodLog snapshots
 * because DailyStats does not store a cost column in the V1 schema.
 */
export async function getDailyStatsByDate(
  userId: string,
  dateStr: string,
): Promise<DailyStatsSummaryResponse> {
  const prisma = requirePrisma();
  const date = parseDateOnly(dateStr);

  const [stats, costAgg, activeGoal, profile] = await Promise.all([
    prisma.dailyStats.findUnique({
      where: {
        userId_date: { userId, date },
      },
      select: {
        caloriesConsumed: true,
        proteinConsumedG: true,
        carbsConsumedG: true,
        fatConsumedG: true,
        waterConsumedMl: true,
        workoutCompleted: true,
      },
    }),
    prisma.foodLog.aggregate({
      where: { userId, loggedDate: date },
      _sum: { costInrSnapshot: true },
    }),
    prisma.goal.findFirst({
      where: { userId, isActive: true },
      select: {
        id: true,
        goalType: true,
        targetCalories: true,
        targetProteinG: true,
        targetCarbsG: true,
        targetFatG: true,
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.profile.findUnique({
      where: { userId },
      select: { dailyFoodBudgetInr: true },
    }),
  ]);

  const totals = {
    caloriesConsumed: roundTo2(stats?.caloriesConsumed ?? 0),
    proteinConsumedG: roundTo2(stats?.proteinConsumedG ?? 0),
    carbsConsumedG: roundTo2(stats?.carbsConsumedG ?? 0),
    fatConsumedG: roundTo2(stats?.fatConsumedG ?? 0),
    costConsumedInr: roundTo2(costAgg._sum.costInrSnapshot ?? 0),
    waterConsumedMl: stats?.waterConsumedMl ?? 0,
    workoutCompleted: stats?.workoutCompleted ?? false,
  };

  const dailyFoodBudgetInr = profile?.dailyFoodBudgetInr ?? null;

  return {
    date: dateStr,
    totals,
    activeGoal,
    dailyFoodBudgetInr,
    remaining: {
      calories: activeGoal ? roundTo2(activeGoal.targetCalories - totals.caloriesConsumed) : null,
      proteinG: activeGoal ? roundTo2(activeGoal.targetProteinG - totals.proteinConsumedG) : null,
      carbsG: activeGoal ? roundTo2(activeGoal.targetCarbsG - totals.carbsConsumedG) : null,
      fatG: activeGoal ? roundTo2(activeGoal.targetFatG - totals.fatConsumedG) : null,
      budgetInr:
        dailyFoodBudgetInr !== null ? roundTo2(dailyFoodBudgetInr - totals.costConsumedInr) : null,
    },
  };
}
