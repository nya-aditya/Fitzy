import { Router } from 'express';
import {
  handleGetMe,
  handleLogin,
  handleRegister,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), handleRegister);
authRouter.post('/login', validate({ body: loginSchema }), handleLogin);
authRouter.get('/me', requireAuth, handleGetMe);

export default authRouter;
