import { z } from 'zod';
import { GoalType } from '../generated/prisma/client.js';

const isoDateOrDateTime = z
  .string()
  .trim()
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    { message: 'Must be a valid ISO date or datetime string' },
  )
  .transform((value) => new Date(value));

/**
 * Strict schema matching existing Goal model fields.
 * Rejects unknown fields (including client-supplied userId).
 */
export const createGoalSchema = z
  .object({
    goalType: z.enum(GoalType),
    targetWeightKg: z
      .number()
      .finite()
      .positive('targetWeightKg must be positive')
      .max(500)
      .nullable()
      .optional(),
    targetCalories: z
      .number()
      .int('targetCalories must be an integer')
      .positive('targetCalories must be positive')
      .max(20000),
    targetProteinG: z
      .number()
      .finite()
      .positive('targetProteinG must be positive')
      .max(1000),
    targetCarbsG: z
      .number()
      .finite()
      .min(0, 'targetCarbsG cannot be negative')
      .max(3000),
    targetFatG: z
      .number()
      .finite()
      .min(0, 'targetFatG cannot be negative')
      .max(1000),
    isActive: z.boolean().optional(),
    startedAt: isoDateOrDateTime.optional(),
    endedAt: isoDateOrDateTime.nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.startedAt && data.endedAt && data.endedAt < data.startedAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['endedAt'],
        message: 'endedAt must be on or after startedAt',
      });
    }
  });

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
