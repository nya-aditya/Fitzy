import { env } from '../config/env.js';

export interface HealthStatus {
  status: 'ok';
  service: 'fitzy-backend';
  environment: string;
  database: 'not_configured' | 'configured';
  uptimeSeconds: number;
  timestamp: string;
}

/**
 * Service layer holds business logic and knows nothing about Express req/res.
 * Once PostgreSQL + Prisma are added in Step 2, this service can also ping the DB.
 */
export function getHealthStatus(): HealthStatus {
  return {
    status: 'ok',
    service: 'fitzy-backend',
    environment: env.NODE_ENV,
    database: env.DATABASE_URL ? 'configured' : 'not_configured',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}
