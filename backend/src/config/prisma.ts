import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

/**
 * Lazily returns the shared PrismaClient instance (or null if DATABASE_URL is unset).
 * Caching on globalThis avoids opening duplicate connection pools during dev reloads.
 */
export function getPrisma(): PrismaClient | null {
  if (!env.DATABASE_URL) {
    return null;
  }

  if (!globalForPrisma.prisma) {
    const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
    globalForPrisma.prisma = new PrismaClient({ adapter });
  }

  return globalForPrisma.prisma;
}

/**
 * Returns the shared PrismaClient or throws a 503 AppError when DB is not configured.
 */
export function requirePrisma(): PrismaClient {
  const prisma = getPrisma();
  if (!prisma) {
    throw new AppError(503, 'DATABASE_UNAVAILABLE', 'Database is not configured');
  }
  return prisma;
}

/**
 * Cleanly closes the PostgreSQL connection pool during graceful shutdown.
 */
export async function disconnectPrisma(): Promise<void> {
  if (globalForPrisma.prisma) {
    await globalForPrisma.prisma.$disconnect();
    delete globalForPrisma.prisma;
  }
}
