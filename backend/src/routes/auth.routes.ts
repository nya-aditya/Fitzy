import { Router } from 'express';
import { handleRegister } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { registerSchema } from '../validators/auth.validator.js';

const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), handleRegister);

export default authRouter;
