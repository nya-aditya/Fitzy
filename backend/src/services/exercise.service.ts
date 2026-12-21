import { requirePrisma } from '../config/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';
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
