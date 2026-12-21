import { Router } from 'express';
import healthRouter from './health.routes.js';

/**
 * Central router for /v1 endpoints.
 * Future V1 routes will mount here as we build each vertical slice:
 *   - /auth
 *   - /profile
 *   - /goals
 *   - /foods
 *   - /food-logs
 *   - /mess-menu
 *   - /workouts
 *   - /recommendations
 *   - /progress
 */
const v1Router = Router();

v1Router.use('/health', healthRouter);

export default v1Router;
