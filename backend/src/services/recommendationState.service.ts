import { requirePrisma } from '../config/prisma.js';
import type { ActivityLevel, DietType, GoalType, WorkoutStatus } from '../generated/prisma/client.js';
import {
  DEFAULT_TIMEZONE,
  formatDateInTimeZone,
  getUtcRangeForLocalDate,
  parseDateOnly,
  roundTo2,
} from '../utils/date.js';

export interface CurrentDayProfile {
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: ActivityLevel;
  dietType: DietType | null;
  hasMessAccess: boolean;
  dailyFoodBudgetInr: number | null;
  timezone: string;
}

export interface CurrentDayGoal {
  id: string;
  goalType: GoalType;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
}

export interface CurrentDayWorkout {
  id: string;
  status: WorkoutStatus;
  startedAt: Date;
  completedAt: Date | null;
}

export interface CurrentDayState {
  currentDate: string;
  timezone: string;
  profile: CurrentDayProfile | null;
  activeGoal: CurrentDayGoal | null;
  dailyStats: {
    caloriesConsumed: number;
    proteinConsumedG: number;
    carbsConsumedG: number;
    fatConsumedG: number;
    costConsumedInr: number;
    workoutCompleted: boolean;
  };
  foodLogsCount: number;
  workouts: CurrentDayWorkout[];
  hasCompletedWorkoutToday: boolean;
  remaining: {
    calories: number | null;
    proteinG: number | null;
    budgetInr: number | null;
  };
}

/**
 * Loads the authenticated user's real current-day state from PostgreSQL using
 * Profile.timezone (default Asia/Kolkata). Accepts an optional `now` instant so
 * midnight timezone behavior is deterministically testable.
 */
export async function buildCurrentDayState(
  userId: string,
  now: Date = new Date(),
): Promise<CurrentDayState> {
  const prisma = requirePrisma();

  // First load profile + active goal so we know the user's timezone before date queries.
  const [profile, activeGoal] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: {
        heightCm: true,
        weightKg: true,
        activityLevel: true,
        dietType: true,
        hasMessAccess: true,
        dailyFoodBudgetInr: true,
        timezone: true,
      },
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
  ]);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const currentDate = formatDateInTimeZone(now, timezone);
  const dateOnly = parseDateOnly(currentDate);
  const { start, end } = getUtcRangeForLocalDate(currentDate, timezone);

  const [stats, foodLogAgg, workouts] = await Promise.all([
    prisma.dailyStats.findUnique({
      where: {
        userId_date: { userId, date: dateOnly },
      },
      select: {
        caloriesConsumed: true,
        proteinConsumedG: true,
        carbsConsumedG: true,
        fatConsumedG: true,
        workoutCompleted: true,
      },
    }),
    prisma.foodLog.aggregate({
      where: { userId, loggedDate: dateOnly },
      _count: { id: true },
      _sum: { costInrSnapshot: true },
    }),
    prisma.workout.findMany({
      where: {
        userId,
        startedAt: {
          gte: start,
          lt: end,
        },
      },
      select: {
        id: true,
        status: true,
        startedAt: true,
        completedAt: true,
      },
      orderBy: [{ startedAt: 'desc' }, { createdAt: 'desc' }],
    }),
  ]);

  const dailyStats = {
    caloriesConsumed: roundTo2(stats?.caloriesConsumed ?? 0),
    proteinConsumedG: roundTo2(stats?.proteinConsumedG ?? 0),
    carbsConsumedG: roundTo2(stats?.carbsConsumedG ?? 0),
    fatConsumedG: roundTo2(stats?.fatConsumedG ?? 0),
    costConsumedInr: roundTo2(foodLogAgg._sum.costInrSnapshot ?? 0),
    workoutCompleted: stats?.workoutCompleted ?? false,
  };

  const hasCompletedWorkoutToday =
    dailyStats.workoutCompleted || workouts.some((w) => w.status === 'COMPLETED');

  const dailyFoodBudgetInr = profile?.dailyFoodBudgetInr ?? null;

  return {
    currentDate,
    timezone,
    profile,
    activeGoal,
    dailyStats,
    foodLogsCount: foodLogAgg._count.id,
    workouts,
    hasCompletedWorkoutToday,
    remaining: {
      calories: activeGoal ? roundTo2(activeGoal.targetCalories - dailyStats.caloriesConsumed) : null,
      proteinG: activeGoal ? roundTo2(activeGoal.targetProteinG - dailyStats.proteinConsumedG) : null,
      budgetInr:
        dailyFoodBudgetInr !== null ? roundTo2(dailyFoodBudgetInr - dailyStats.costConsumedInr) : null,
    },
  };
}
