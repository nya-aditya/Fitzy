import { Router } from 'express';
import { handleLogin, handleRegister } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const authRouter = Router();

authRouter.post('/register', validate({ body: registerSchema }), handleRegister);
authRouter.post('/login', validate({ body: loginSchema }), handleLogin);

export default authRouter;
