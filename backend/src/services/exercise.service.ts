import { requirePrisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import type { ListExercisesQuery } from '../validators/exercise.validator.js';

const exerciseSelect = {
  id: true,
  name: true,
  category: true,
  muscleGroup: true,
  equipment: true,
  description: true,
} satisfies Prisma.ExerciseSelect;

/**
 * Queries exercises directly in PostgreSQL using AND semantics across all active filters.
 */
export async function listExercises(filters: ListExercisesQuery) {
  const prisma = requirePrisma();

  const where: Prisma.ExerciseWhereInput = {};

  if (filters.search !== undefined) {
    where.name = { contains: filters.search, mode: 'insensitive' };
  }

  if (filters.category !== undefined) {
    where.category = filters.category;
  }

  if (filters.muscleGroup !== undefined) {
    where.muscleGroup = { contains: filters.muscleGroup, mode: 'insensitive' };
  }

  return prisma.exercise.findMany({
    where,
    select: exerciseSelect,
    orderBy: { name: 'asc' },
  });
}

/**
 * Fetches a single exercise by UUID or throws a 404 AppError.
 */
export async function getExerciseById(id: string) {
  const prisma = requirePrisma();

  const exercise = await prisma.exercise.findUnique({
    where: { id },
    select: exerciseSelect,
  });

  if (!exercise) {
    throw new AppError(404, 'EXERCISE_NOT_FOUND', `Exercise ${id} not found`);
  }

  return exercise;
}
