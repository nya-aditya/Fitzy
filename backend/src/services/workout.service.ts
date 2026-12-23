import { requirePrisma } from '../config/prisma.js';
import { Prisma, WorkoutStatus } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import {
  DEFAULT_TIMEZONE,
  formatDateInTimeZone,
  getUtcRangeForLocalDate,
  parseDateOnly,
} from '../utils/date.js';
import type { CreateWorkoutInput } from '../validators/workout.validator.js';

export const workoutSummarySelect = {
  id: true,
  name: true,
  workoutType: true,
  startedAt: true,
  completedAt: true,
  durationMinutes: true,
  status: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WorkoutSelect;

export type WorkoutSummaryResponse = Prisma.WorkoutGetPayload<{
  select: typeof workoutSummarySelect;
}>;

/**
 * Resolves the user's configured IANA timezone or falls back to Asia/Kolkata.
 */
async function getUserTimeZone(userId: string): Promise<string> {
  const prisma = requirePrisma();
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { timezone: true },
  });
  return profile?.timezone ?? DEFAULT_TIMEZONE;
}

/**
 * Creates a workout owned by the authenticated user.
 * When created with status COMPLETED, atomically marks DailyStats.workoutCompleted = true
 * for the workout's calendar date in the user's timezone.
 */
export async function createWorkout(
  userId: string,
  input: CreateWorkoutInput,
): Promise<WorkoutSummaryResponse> {
  const prisma = requirePrisma();
  const status = input.status ?? WorkoutStatus.IN_PROGRESS;
  const startedAt = input.startedAt ?? new Date();

  const createData: Prisma.WorkoutUncheckedCreateInput = {
    userId,
    name: input.name,
    startedAt,
    status,
  };

  if (input.workoutType !== undefined) {
    createData.workoutType = input.workoutType;
  }
  if (input.completedAt !== undefined) {
    createData.completedAt = input.completedAt;
  } else if (status === WorkoutStatus.COMPLETED) {
    createData.completedAt = startedAt;
  }
  if (input.durationMinutes !== undefined) {
    createData.durationMinutes = input.durationMinutes;
  }
  if (input.notes !== undefined) {
    createData.notes = input.notes;
  }

  const timeZone =
    status === WorkoutStatus.COMPLETED ? await getUserTimeZone(userId) : DEFAULT_TIMEZONE;

  try {
    return await prisma.$transaction(async (tx) => {
      const workout = await tx.workout.create({
        data: createData,
        select: workoutSummarySelect,
      });

      if (status === WorkoutStatus.COMPLETED) {
        const date = parseDateOnly(formatDateInTimeZone(startedAt, timeZone));
        await tx.dailyStats.upsert({
          where: { userId_date: { userId, date } },
          create: { userId, date, workoutCompleted: true },
          update: { workoutCompleted: true },
        });
      }

      return workout;
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists');
    }
    throw err;
  }
}

/**
 * Lists workouts owned by the authenticated user whose startedAt falls on
 * the requested calendar date in their profile timezone, newest first.
 */
export async function listWorkoutsByDate(
  userId: string,
  dateStr: string,
): Promise<WorkoutSummaryResponse[]> {
  const prisma = requirePrisma();
  const timeZone = await getUserTimeZone(userId);
  const { start, end } = getUtcRangeForLocalDate(dateStr, timeZone);

  return prisma.workout.findMany({
    where: {
      userId,
      startedAt: {
        gte: start,
        lt: end,
      },
    },
    select: workoutSummarySelect,
    orderBy: [{ startedAt: 'desc' }, { createdAt: 'desc' }],
  });
}
