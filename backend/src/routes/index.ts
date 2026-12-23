import { Router } from 'express';
import authRouter from './auth.routes.js';
import dailyStatsRouter from './dailyStats.routes.js';
import exerciseRouter from './exercise.routes.js';
import foodRouter from './food.routes.js';
import foodLogRouter from './foodLog.routes.js';
import goalRouter from './goal.routes.js';
import healthRouter from './health.routes.js';
import profileRouter from './profile.routes.js';
import recommendationRouter from './recommendation.routes.js';
import workoutRouter from './workout.routes.js';

/**
 * Central router for /v1 endpoints.
 * Future V1 routes will mount here as we build each vertical slice:
 *   - /progress
 */
const v1Router = Router();

v1Router.use('/health', healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use('/profile', profileRouter);
v1Router.use('/goals', goalRouter);
v1Router.use('/foods', foodRouter);
v1Router.use('/food-logs', foodLogRouter);
v1Router.use('/daily-stats', dailyStatsRouter);
v1Router.use('/exercises', exerciseRouter);
v1Router.use('/workouts', workoutRouter);
v1Router.use('/recommendations', recommendationRouter);

export default v1Router;
