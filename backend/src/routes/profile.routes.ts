import { Router } from 'express';
import { handleGetProfile, handleUpsertProfile } from '../controllers/profile.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { upsertProfileSchema } from '../validators/profile.validator.js';

const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get('/', handleGetProfile);
profileRouter.put('/', validate({ body: upsertProfileSchema }), handleUpsertProfile);

export default profileRouter;
