import { z } from 'zod';
import { ExerciseCategory } from '../generated/prisma/client.js';

const optionalTrimmedString = z
  .string()
  .trim()
  .min(1, 'Must not be empty')
  .max(100, 'Must be 100 characters or fewer')
  .optional();

export const listExercisesQuerySchema = z.object({
  search: optionalTrimmedString,
  category: z.enum(ExerciseCategory).optional(),
  muscleGroup: optionalTrimmedString,
});

export type ListExercisesQuery = z.infer<typeof listExercisesQuerySchema>;
