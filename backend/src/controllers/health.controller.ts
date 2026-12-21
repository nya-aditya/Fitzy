import type { Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service.js';

/**
 * Controller layer stays thin: calls health service and maps status to HTTP code.
 */
export async function handleGetHealth(_req: Request, res: Response): Promise<void> {
  const health = await getHealthStatus();
  const httpStatus = health.status === 'ok' ? 200 : 503;
  res.status(httpStatus).json({ data: health });
}
