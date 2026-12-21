import 'dotenv/config';
import { defineConfig, env } from 'prisma/config';

/**
 * Prisma 7 central configuration.
 * Connection URLs live here instead of inside prisma/schema.prisma.
 */
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
