import type { Request, Response } from 'express';
import { registerUser } from '../services/auth.service.js';
import type { RegisterInput } from '../validators/auth.validator.js';

export async function handleRegister(_req: Request, res: Response): Promise<void> {
  const body = res.locals.validated.body as RegisterInput;
  const result = await registerUser(body);

  res.status(201).json({ data: result });
}
