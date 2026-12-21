import { z } from 'zod';

const normalizedEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Must be a valid email address'));

/**
 * Passwords are intentionally NOT trimmed or lowercased so user characters are preserved.
 */
export const registerSchema = z.object({
  email: normalizedEmail,
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  name: z.string().trim().min(1, 'Name must not be empty').max(100).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
