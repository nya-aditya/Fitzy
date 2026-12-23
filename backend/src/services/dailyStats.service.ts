import type { Prisma } from '../generated/prisma/client.js';
import { roundTo2 } from '../utils/date.js';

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
