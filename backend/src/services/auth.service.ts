import { requirePrisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import { signAccessToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';

const publicUserSelect = {
  id: true,
  email: true,
  name: true,
} satisfies Prisma.UserSelect;

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    name: string;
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

/**
 * Authenticates a user by normalized email and password.
 * Always returns the same generic error for unknown emails or wrong passwords.
 */
export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const prisma = requirePrisma();

  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const isPasswordValid = await verifyPassword(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signAccessToken(user.id);
  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    token,
  };
}

/**
 * Fetches safe public fields for the currently authenticated user.
 */
export async function getCurrentUser(
  userId: string,
): Promise<{ id: string; email: string; name: string }> {
  const prisma = requirePrisma();

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: publicUserSelect,
    });

    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists');
    }

    return user;
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2023') {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token');
    }
    throw err;
  }
}
