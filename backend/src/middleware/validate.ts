import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { AppError } from '../utils/AppError.js';

interface ValidationSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/**
 * Validates incoming request data with Zod before it reaches a controller.
 *
 * In Express 5, `req.query` is read-only (a getter), so parsed values are stored
 * on `res.locals.validated` for all targets, and `req.body` is also replaced
 * with its parsed/coerced value for convenience.
 */
export function validate(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const validated: Record<string, unknown> = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        return next(toValidationError('body', result.error.issues));
      }
      req.body = result.data;
      validated.body = result.data;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        return next(toValidationError('query', result.error.issues));
      }
      validated.query = result.data;
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        return next(toValidationError('params', result.error.issues));
      }
      validated.params = result.data;
    }

    res.locals.validated = validated;
    next();
  };
}

function toValidationError(
  source: 'body' | 'query' | 'params',
  issues: z.ZodIssue[],
): AppError {
  const details = issues.map((issue) => ({
    source,
    field: issue.path.join('.'),
    message: issue.message,
  }));

  return new AppError(400, 'VALIDATION_ERROR', `Invalid request ${source}`, details);
}
