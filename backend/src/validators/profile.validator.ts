import { z } from 'zod';
import { ActivityLevel, DietType, Gender } from '../generated/prisma/client.js';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidTimeZone(value: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isValidDateOfBirth(value: string): boolean {
  if (!DATE_ONLY_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return false;
  }
  const today = new Date();
  const maxYear = today.getUTCFullYear() - 10;
  const minYear = today.getUTCFullYear() - 120;
  const year = date.getUTCFullYear();
  return date <= today && year >= minYear && year <= maxYear;
}

/**
 * Strict schema: rejects unknown fields (including client-supplied userId)
 * so ownership always comes exclusively from req.userId.
 */
export const upsertProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name must not be empty').max(100).optional(),
    dateOfBirth: z
      .string()
      .refine(isValidDateOfBirth, {
        message: 'dateOfBirth must be a valid YYYY-MM-DD date for an age between 10 and 120',
      })
      .nullable()
      .optional(),
    gender: z.enum(Gender).nullable().optional(),
    heightCm: z.number().finite().positive('heightCm must be positive').max(300).nullable().optional(),
    weightKg: z.number().finite().positive('weightKg must be positive').max(500).nullable().optional(),
    activityLevel: z.enum(ActivityLevel).optional(),
    dietType: z.enum(DietType).nullable().optional(),
    hasMessAccess: z.boolean().optional(),
    dailyFoodBudgetInr: z
      .number()
      .int('dailyFoodBudgetInr must be an integer')
      .min(0, 'dailyFoodBudgetInr cannot be negative')
      .max(100000)
      .nullable()
      .optional(),
    timezone: z
      .string()
      .trim()
      .min(1, 'timezone must not be empty')
      .refine(isValidTimeZone, { message: 'timezone must be a valid IANA timezone' })
      .optional(),
  })
  .strict();

export type UpsertProfileInput = z.infer<typeof upsertProfileSchema>;
