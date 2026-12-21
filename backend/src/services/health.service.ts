import { env } from '../config/env.js';
import { getPrisma } from '../config/prisma.js';

export type DatabaseStatus = 'connected' | 'disconnected' | 'not_configured';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  service: 'fitzy-backend';
  environment: string;
  database: DatabaseStatus;
  uptimeSeconds: number;
  timestamp: string;
}

/**
 * Service layer holds business logic and knows nothing about Express req/res.
 * Pings PostgreSQL via Prisma when DATABASE_URL is configured.
 */
export async function getHealthStatus(): Promise<HealthStatus> {
  const database = await checkDatabaseStatus();
  const status = database === 'disconnected' ? 'degraded' : 'ok';

  return {
    status,
    service: 'fitzy-backend',
    environment: env.NODE_ENV,
    database,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

async function checkDatabaseStatus(): Promise<DatabaseStatus> {
  const prisma = getPrisma();
  if (!prisma) {
    return 'not_configured';
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return 'connected';
  } catch (err) {
    console.error('Database health check failed:', err);
    return 'disconnected';
  }
}
