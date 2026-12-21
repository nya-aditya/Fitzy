import { Router } from 'express';
import exerciseRouter from './exercise.routes.js';
import foodRouter from './food.routes.js';
import healthRouter from './health.routes.js';

/**
 * Central router for /v1 endpoints.
 * Future V1 routes will mount here as we build each vertical slice:
 *   - /auth
 *   - /profile
 *   - /goals
 *   - /food-logs
 *   - /workouts
 *   - /recommendations
 *   - /progress
 */
const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/foods', foodRouter);
v1Router.use('/exercises', exerciseRouter);

export default v1Router;
