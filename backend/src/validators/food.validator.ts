import { z } from 'zod';
import { DietType } from '../generated/prisma/client.js';

const optionalTrimmedString = z
  .string()
  .trim()
  .min(1, 'Must not be empty')
  .max(100, 'Must be 100 characters or fewer')
  .optional();

/**
 * Parses a query-string number safely: rejects empty strings, NaN, Infinity, and negatives.
 */
const optionalNonNegativeNumber = z
  .string()
  .trim()
  .min(1, 'maxCostInr must be a non-negative number')
  .transform((value, ctx) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'maxCostInr must be a finite number greater than or equal to 0',
      });
      return z.NEVER;
    }
    return parsed;
  })
  .optional();

export const listFoodsQuerySchema = z.object({
  search: optionalTrimmedString,
  category: optionalTrimmedString,
  dietType: z.enum(DietType).optional(),
  maxCostInr: optionalNonNegativeNumber,
});

export type ListFoodsQuery = z.infer<typeof listFoodsQuerySchema>;

export const foodIdParamsSchema = z.object({
  id: z.uuid('Food id must be a valid UUID'),
});

export type FoodIdParams = z.infer<typeof foodIdParamsSchema>;
