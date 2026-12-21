import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRouter from './routes/health.routes.js';
import v1Router from './routes/index.js';

/**
 * Builds the Express app without starting the HTTP server.
 * Keeping app creation separate from server.listen() makes future tests simple.
 */
export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  // Convenience root health check + versioned API prefix
  app.use('/health', healthRouter);
  app.use('/v1', v1Router);

  // Must come after all routes
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
