import { Router } from 'express';
import { handleGetHealth } from '../controllers/health.controller.js';

const healthRouter = Router();

healthRouter.get('/', handleGetHealth);

export default healthRouter;
