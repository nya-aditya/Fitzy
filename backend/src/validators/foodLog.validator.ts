import { z } from 'zod';
import { MealType } from '../generated/prisma/client.js';
import { isValidDateOnly } from '../utils/date.js';

const consumedAtSchema = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: 'consumedAt must be a valid ISO datetime string',
  })
  .transform((value) => new Date(value));

export const dateQuerySchema = z.object({
  date: z
    .string()
    .trim()
    .refine(isValidDateOnly, {
      message: 'date must be a valid YYYY-MM-DD calendar date',
    }),
});

/**
 * Strict schema: rejects unknown fields (including client-supplied userId)
 * so ownership always comes exclusively from req.userId.
 */
export const createFoodLogSchema = z
  .object({
    foodId: z.uuid('foodId must be a valid UUID'),
    mealType: z.enum(MealType),
    quantity: z
      .number()
      .finite('quantity must be a finite number')
      .positive('quantity must be greater than 0')
      .max(100, 'quantity must be 100 or fewer'),
    consumedAt: consumedAtSchema.optional(),
  })
  .strict();

export const foodLogIdParamsSchema = z.object({
  id: z.uuid('FoodLog id must be a valid UUID'),
});

export type CreateFoodLogInput = z.infer<typeof createFoodLogSchema>;
export type DateQuery = z.infer<typeof dateQuerySchema>;
export type FoodLogIdParams = z.infer<typeof foodLogIdParamsSchema>;
