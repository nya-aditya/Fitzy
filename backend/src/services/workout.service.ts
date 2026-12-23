import { requirePrisma } from '../config/prisma.js';
import { Prisma, WorkoutStatus } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import {
  DEFAULT_TIMEZONE,
  formatDateInTimeZone,
  getUtcRangeForLocalDate,
  parseDateOnly,
} from '../utils/date.js';
import type {
  CreateWorkoutInput,
  CreateWorkoutSetInput,
} from '../validators/workout.validator.js';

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

export const workoutSetSelect = {
  id: true,
  workoutId: true,
  exerciseId: true,
  setNumber: true,
  reps: true,
  weightKg: true,
  durationSeconds: true,
  isCompleted: true,
  createdAt: true,
  updatedAt: true,
  exercise: {
    select: {
      id: true,
      name: true,
      category: true,
      muscleGroup: true,
      equipment: true,
    },
  },
} satisfies Prisma.WorkoutSetSelect;

type SelectedWorkoutSet = Prisma.WorkoutSetGetPayload<{ select: typeof workoutSetSelect }>;

export interface WorkoutSetResponse {
  id: string;
  workoutId: string;
  exerciseId: string;
  setNumber: number;
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
  isCompleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  exercise: SelectedWorkoutSet['exercise'];
}

export interface WorkoutDetailResponse extends WorkoutSummaryResponse {
  sets: WorkoutSetResponse[];
}

function serializeWorkoutSet(set: SelectedWorkoutSet): WorkoutSetResponse {
  return {
    ...set,
    weightKg: set.weightKg !== null ? Number(set.weightKg) : null,
  };
}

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

/**
 * Fetches a single workout owned by the authenticated user along with its sets
 * (ordered by setNumber ASC) and related exercise info.
 */
export async function getWorkoutById(
  userId: string,
  id: string,
): Promise<WorkoutDetailResponse> {
  const prisma = requirePrisma();

  const workout = await prisma.workout.findFirst({
    where: { id, userId },
    select: {
      ...workoutSummarySelect,
      sets: {
        select: workoutSetSelect,
        orderBy: [{ setNumber: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });

  if (!workout) {
    throw new AppError(404, 'WORKOUT_NOT_FOUND', `Workout ${id} not found`);
  }

  return {
    ...workout,
    sets: workout.sets.map(serializeWorkoutSet),
  };
}

/**
 * Adds a set to a workout owned by the authenticated user after verifying
 * that both the owned workout and the referenced catalog exercise exist.
 */
export async function addWorkoutSet(
  userId: string,
  workoutId: string,
  input: CreateWorkoutSetInput,
): Promise<WorkoutSetResponse> {
  const prisma = requirePrisma();

  const [workout, exercise] = await Promise.all([
    prisma.workout.findFirst({
      where: { id: workoutId, userId },
      select: { id: true },
    }),
    prisma.exercise.findUnique({
      where: { id: input.exerciseId },
      select: { id: true },
    }),
  ]);

  if (!workout) {
    throw new AppError(404, 'WORKOUT_NOT_FOUND', `Workout ${workoutId} not found`);
  }

  if (!exercise) {
    throw new AppError(404, 'EXERCISE_NOT_FOUND', `Exercise ${input.exerciseId} not found`);
  }

  const createData: Prisma.WorkoutSetUncheckedCreateInput = {
    workoutId: workout.id,
    exerciseId: exercise.id,
    setNumber: input.setNumber,
  };

  if (input.reps !== undefined) {
    createData.reps = input.reps;
  }
  if (input.weightKg !== undefined) {
    createData.weightKg = input.weightKg;
  }
  if (input.durationSeconds !== undefined) {
    createData.durationSeconds = input.durationSeconds;
  }
  if (input.isCompleted !== undefined) {
    createData.isCompleted = input.isCompleted;
  }

  try {
    const created = await prisma.workoutSet.create({
      data: createData,
      select: workoutSetSelect,
    });

    return serializeWorkoutSet(created);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(
        409,
        'DUPLICATE_WORKOUT_SET',
        `Set ${input.setNumber} for this exercise already exists in this workout`,
      );
    }
    throw err;
  }
}

/**
 * Deletes a workout owned by the authenticated user. Child WorkoutSet rows are
 * removed automatically by the database ON DELETE CASCADE foreign key.
 * If the deleted workout was COMPLETED, recomputes DailyStats.workoutCompleted
 * for that user's local calendar date.
 */
export async function deleteWorkout(userId: string, id: string): Promise<{ id: string }> {
  const prisma = requirePrisma();
  const timeZone = await getUserTimeZone(userId);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workout.findFirst({
      where: { id, userId },
      select: {
        id: true,
        status: true,
        startedAt: true,
      },
    });

    if (!existing) {
      throw new AppError(404, 'WORKOUT_NOT_FOUND', `Workout ${id} not found`);
    }

    const deleted = await tx.workout.deleteMany({
      where: { id, userId },
    });

    if (deleted.count === 0) {
      throw new AppError(404, 'WORKOUT_NOT_FOUND', `Workout ${id} not found`);
    }

    if (existing.status === WorkoutStatus.COMPLETED) {
      const localDateStr = formatDateInTimeZone(existing.startedAt, timeZone);
      const { start, end } = getUtcRangeForLocalDate(localDateStr, timeZone);
      const remainingCompleted = await tx.workout.count({
        where: {
          userId,
          status: WorkoutStatus.COMPLETED,
          startedAt: {
            gte: start,
            lt: end,
          },
        },
      });

      if (remainingCompleted === 0) {
        const date = parseDateOnly(localDateStr);
        await tx.dailyStats.updateMany({
          where: { userId, date },
          data: { workoutCompleted: false },
        });
      }
    }

    return { id: existing.id };
  });
}
