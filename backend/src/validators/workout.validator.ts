import { z } from 'zod';
import { WorkoutStatus } from '../generated/prisma/client.js';

const isoDateTimeSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'Must be a valid ISO date or datetime string',
  })
  .transform((value) => new Date(value));

/**
 * Strict schema matching the existing Workout model fields.
 * Rejects unknown fields (including client-supplied userId).
 */
export const createWorkoutSchema = z
  .object({
    name: z.string().trim().min(1, 'name must not be empty').max(120, 'name must be 120 characters or fewer'),
    workoutType: z.string().trim().min(1).max(60).nullable().optional(),
    startedAt: isoDateTimeSchema.optional(),
    completedAt: isoDateTimeSchema.nullable().optional(),
    durationMinutes: z
      .number()
      .int('durationMinutes must be an integer')
      .min(0, 'durationMinutes cannot be negative')
      .max(1440)
      .nullable()
      .optional(),
    status: z.enum(WorkoutStatus).optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startedAt && data.completedAt && data.completedAt < data.startedAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['completedAt'],
        message: 'completedAt must be on or after startedAt',
      });
    }
  });

export const workoutIdParamsSchema = z.object({
  id: z.uuid('Workout id must be a valid UUID'),
});

/**
 * Strict schema matching the existing WorkoutSet model fields.
 * Supports strength (reps + weightKg), bodyweight (reps, weightKg = 0 or omitted),
 * and cardio/timed sets (durationSeconds only).
 */
export const createWorkoutSetSchema = z
  .object({
    exerciseId: z.uuid('exerciseId must be a valid UUID'),
    setNumber: z
      .number()
      .int('setNumber must be an integer')
      .positive('setNumber must be greater than 0')
      .max(100),
    reps: z
      .number()
      .int('reps must be an integer')
      .min(0, 'reps cannot be negative')
      .max(10000)
      .nullable()
      .optional(),
    weightKg: z
      .number()
      .finite('weightKg must be a finite number')
      .min(0, 'weightKg cannot be negative')
      .max(2000, 'weightKg must be 2000 or fewer')
      .nullable()
      .optional(),
    durationSeconds: z
      .number()
      .int('durationSeconds must be an integer')
      .min(0, 'durationSeconds cannot be negative')
      .max(86400)
      .nullable()
      .optional(),
    isCompleted: z.boolean().optional(),
  })
  .strict();

export type CreateWorkoutInput = z.infer<typeof createWorkoutSchema>;
export type WorkoutIdParams = z.infer<typeof workoutIdParamsSchema>;
export type CreateWorkoutSetInput = z.infer<typeof createWorkoutSetSchema>;

/**
 * Strict schema for completing an IN_PROGRESS workout.
 * Accepts optional body (empty request body or `{}` is allowed).
 */
export const completeWorkoutSchema = z
  .object({
    durationMinutes: z
      .number()
      .int('durationMinutes must be an integer')
      .min(0, 'durationMinutes cannot be negative')
      .max(1440)
      .nullable()
      .optional(),
    notes: z.string().trim().max(1000).nullable().optional(),
    completedAt: isoDateTimeSchema.optional(),
  })
  .strict()
  .optional();

export type CompleteWorkoutInput = z.infer<typeof completeWorkoutSchema>;
