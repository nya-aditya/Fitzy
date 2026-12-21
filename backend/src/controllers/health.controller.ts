import type { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service.js';

/**
 * Controller layer stays thin: reads from HTTP req, calls a service, writes HTTP res.
 */
export function handleGetHealth(_req: Request, res: Response): void {
  const health = getHealthStatus();
  res.status(200).json({ data: health });
}
