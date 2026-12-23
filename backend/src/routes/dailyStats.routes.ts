import { Router } from 'express';
import { handleGetDailyStats } from '../controllers/dailyStats.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { dateQuerySchema } from '../validators/foodLog.validator.js';

const dailyStatsRouter = Router();

dailyStatsRouter.use(requireAuth);

dailyStatsRouter.get('/', validate({ query: dateQuerySchema }), handleGetDailyStats);

export default dailyStatsRouter;
