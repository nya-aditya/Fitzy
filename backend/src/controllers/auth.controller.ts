import type { Request, Response } from 'express';
import { loginUser, registerUser } from '../services/auth.service.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

export async function handleRegister(_req: Request, res: Response): Promise<void> {
  const body = res.locals.validated.body as RegisterInput;
  const result = await registerUser(body);

  res.status(201).json({ data: result });
}

export async function handleLogin(_req: Request, res: Response): Promise<void> {
  const body = res.locals.validated.body as LoginInput;
  const result = await loginUser(body);

  res.status(200).json({ data: result });
}
