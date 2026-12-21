import { requirePrisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken } from '../utils/jwt.js';
import { hashPassword } from '../utils/password.js';
import type { RegisterInput } from '../validators/auth.validator.js';

const publicUserSelect = {
  id: true,
  email: true,
} satisfies Prisma.UserSelect;

export interface AuthResponse {
  user: {
    id: string;
    email: string;
  };
  token: string;
}

/**
 * Registers a new user with a normalized email and scrypt-hashed password.
 * Never returns passwordHash or raw Prisma errors.
 */
export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  const prisma = requirePrisma();

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const derivedName = input.name ?? (input.email.split('@')[0] || 'Fitzy User');

  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        name: derivedName,
        passwordHash,
      },
      select: publicUserSelect,
    });

    const token = signAccessToken(user.id);
    return { user, token };
  } catch (err) {
    // Handle concurrent registrations racing on the unique email index.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists');
    }
    throw err;
  }
}
