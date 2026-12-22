import { requirePrisma } from '../config/prisma.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../utils/AppError.js';
import type { CreateGoalInput } from '../validators/goal.validator.js';

const goalSelect = {
  id: true,
  goalType: true,
  targetWeightKg: true,
  targetCalories: true,
  targetProteinG: true,
  targetCarbsG: true,
  targetFatG: true,
  isActive: true,
  startedAt: true,
  endedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.GoalSelect;

export type GoalResponse = Prisma.GoalGetPayload<{ select: typeof goalSelect }>;

/**
 * Lists all goals owned by the authenticated user, active & newest first.
 */
export async function listGoalsByUserId(userId: string): Promise<GoalResponse[]> {
  const prisma = requirePrisma();

  return prisma.goal.findMany({
    where: { userId },
    select: goalSelect,
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });
}

/**
 * Returns the authenticated user's currently active goal, or null if none is active.
 */
export async function getActiveGoalByUserId(userId: string): Promise<GoalResponse | null> {
  const prisma = requirePrisma();

  return prisma.goal.findFirst({
    where: { userId, isActive: true },
    select: goalSelect,
    orderBy: { createdAt: 'desc' },
  });
}

/**
 * Creates a goal for the authenticated user.
 *
 * When isActive is true (default), atomically deactivates any existing active
 * goals for THIS user inside a Prisma transaction before inserting the new goal.
 */
export async function createGoal(userId: string, input: CreateGoalInput): Promise<GoalResponse> {
  const prisma = requirePrisma();
  const isActive = input.isActive ?? true;

  const createData: Prisma.GoalUncheckedCreateInput = {
    userId,
    goalType: input.goalType,
    targetCalories: input.targetCalories,
    targetProteinG: input.targetProteinG,
    targetCarbsG: input.targetCarbsG,
    targetFatG: input.targetFatG,
    isActive,
  };

  if (input.targetWeightKg !== undefined) {
    createData.targetWeightKg = input.targetWeightKg;
  }
  if (input.startedAt !== undefined) {
    createData.startedAt = input.startedAt;
  }
  if (input.endedAt !== undefined) {
    createData.endedAt = input.endedAt;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      if (isActive) {
        await tx.goal.updateMany({
          where: { userId, isActive: true },
          data: {
            isActive: false,
            endedAt: input.startedAt ?? new Date(),
          },
        });
      }

      return tx.goal.create({
        data: createData,
        select: goalSelect,
      });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
      throw new AppError(401, 'UNAUTHORIZED', 'Authenticated user no longer exists');
    }
    throw err;
  }
}
