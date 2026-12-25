import { requirePrisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import type { UpsertProfileInput } from '../validators/profile.validator.js';

const profileSelect = {
  id: true,
  dateOfBirth: true,
  gender: true,
  heightCm: true,
  weightKg: true,
  activityLevel: true,
  dietType: true,
  hasMessAccess: true,
  dailyFoodBudgetInr: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProfileSelect;

type SelectedProfile = Prisma.ProfileGetPayload<{ select: typeof profileSelect }>;

export interface ProfileResponse {
  id: string;
  dateOfBirth: string | null;
  gender: SelectedProfile['gender'];
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: SelectedProfile['activityLevel'];
  dietType: SelectedProfile['dietType'];
  hasMessAccess: boolean;
  dailyFoodBudgetInr: number | null;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

function serializeProfile(profile: SelectedProfile): ProfileResponse {
  return {
    ...profile,
    dateOfBirth: profile.dateOfBirth ? profile.dateOfBirth.toISOString().slice(0, 10) : null,
  };
}

/**
 * Returns the authenticated user's profile, or null if onboarding is not saved yet.
 */
export async function getProfileByUserId(userId: string): Promise<ProfileResponse | null> {
  const prisma = requirePrisma();

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: profileSelect,
  });

  return profile ? serializeProfile(profile) : null;
}

/**
 * Atomically creates or updates the authenticated user's profile via Prisma upsert.
 * Only fields explicitly provided by the caller are modified on update.
 */
export async function upsertProfile(
  userId: string,
  input: UpsertProfileInput,
): Promise<ProfileResponse> {
  const prisma = requirePrisma();

  const createData: Prisma.ProfileUncheckedCreateInput = { userId };
  const updateData: Prisma.ProfileUncheckedUpdateInput = {};

  if (input.dateOfBirth !== undefined) {
    const dob = input.dateOfBirth === null ? null : new Date(`${input.dateOfBirth}T00:00:00.000Z`);
    createData.dateOfBirth = dob;
    updateData.dateOfBirth = dob;
  }
  if (input.gender !== undefined) {
    createData.gender = input.gender;
    updateData.gender = input.gender;
  }
  if (input.heightCm !== undefined) {
    createData.heightCm = input.heightCm;
    updateData.heightCm = input.heightCm;
  }
  if (input.weightKg !== undefined) {
    createData.weightKg = input.weightKg;
    updateData.weightKg = input.weightKg;
  }
  if (input.activityLevel !== undefined) {
    createData.activityLevel = input.activityLevel;
    updateData.activityLevel = input.activityLevel;
  }
  if (input.dietType !== undefined) {
    createData.dietType = input.dietType;
    updateData.dietType = input.dietType;
  }
  if (input.hasMessAccess !== undefined) {
    createData.hasMessAccess = input.hasMessAccess;
    updateData.hasMessAccess = input.hasMessAccess;
  }
  if (input.dailyFoodBudgetInr !== undefined) {
    createData.dailyFoodBudgetInr = input.dailyFoodBudgetInr;
    updateData.dailyFoodBudgetInr = input.dailyFoodBudgetInr;
  }
  if (input.timezone !== undefined) {
    createData.timezone = input.timezone;
    updateData.timezone = input.timezone;
  }

  try {
    const profile = await prisma.$transaction(async (tx) => {
      if (input.name !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { name: input.name },
          select: { id: true },
        });
      }

      return tx.profile.upsert({
        where: { userId },
        create: createData,
        update: updateData,
        select: profileSelect,
      });
    });

    return serializeProfile(profile);
  } catch (err) {
    // Missing user record during user.update (P2025) or FK failure on profile.upsert (P2003).
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      (err.code === 'P2003' || err.code === 'P2025')
    ) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists');
    }
    throw err;
  }
}
