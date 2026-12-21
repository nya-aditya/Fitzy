import 'dotenv/config';
import { z } from 'zod';

/**
 * Validate environment variables once at startup so the server fails fast
 * with a clear error instead of crashing later with `undefined`.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1).default('*'),
  // Optional until Step 2 (PostgreSQL + Prisma setup).
  DATABASE_URL: z.string().min(1).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.issues);
  process.exit(1);
}

export const env = parsed.data;
