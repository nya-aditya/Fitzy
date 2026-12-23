import { Router } from 'express';
import { handleGetCurrentRecommendation } from '../controllers/recommendation.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';

const recommendationRouter = Router();

recommendationRouter.use(requireAuth);

recommendationRouter.get('/now', handleGetCurrentRecommendation);

export default recommendationRouter;
