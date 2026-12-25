import { getActiveGoal, type Goal, type GoalType } from '@/lib/goals';
import { getProfile, type ActivityLevel, type Profile } from '@/lib/profile';

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

export interface OnboardingCheckResult {
  profile: Profile | null;
  activeGoal: Goal | null;
  isComplete: boolean;
}

/**
 * Centralized onboarding completion rule.
 * Optional fields (gender, dateOfBirth, dailyFoodBudgetInr) do not block completion.
 */
export function isOnboardingComplete(
  profile: Profile | null,
  activeGoal: Goal | null,
): boolean {
  if (!profile || !activeGoal) {
    return false;
  }

  return (
    profile.heightCm !== null &&
    profile.heightCm > 0 &&
    profile.weightKg !== null &&
    profile.weightKg > 0 &&
    Boolean(profile.activityLevel) &&
    profile.dietType !== null &&
    profile.timezone.trim().length > 0
  );
}

/**
 * Fetches profile and active goal in parallel to decide whether onboarding is needed.
 */
export async function fetchOnboardingStatus(): Promise<OnboardingCheckResult> {
  const [profile, activeGoal] = await Promise.all([getProfile(), getActiveGoal()]);

  return {
    profile,
    activeGoal,
    isComplete: isOnboardingComplete(profile, activeGoal),
  };
}

/**
 * Detects the device's IANA timezone safely, falling back to Asia/Kolkata.
 */
export function getDeviceTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return resolved && resolved.trim().length > 0 ? resolved : DEFAULT_TIMEZONE;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  SEDENTARY: 28,
  LIGHT: 30,
  MODERATE: 33,
  ACTIVE: 36,
  VERY_ACTIVE: 39,
};

/**
 * Produces editable starter daily nutrition targets so POST /v1/goals receives
 * realistic values without modifying backend business logic.
 */
export function buildStarterGoalTargets(params: {
  weightKg: number;
  activityLevel: ActivityLevel;
  goalType: GoalType;
}): {
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
} {
  const maintenance = params.weightKg * ACTIVITY_MULTIPLIER[params.activityLevel];

  let calorieOffset = 0;
  let proteinPerKg = 1.6;
  if (params.goalType === 'MUSCLE_GAIN') {
    calorieOffset = 250;
    proteinPerKg = 1.8;
  } else if (params.goalType === 'FAT_LOSS') {
    calorieOffset = -350;
    proteinPerKg = 1.9;
  }

  const targetCalories = Math.max(1200, Math.round((maintenance + calorieOffset) / 10) * 10);
  const targetProteinG = Math.max(50, Math.round(params.weightKg * proteinPerKg));
  const targetFatG = Math.max(40, Math.round((targetCalories * 0.25) / 9));
  const remainingCalories = Math.max(0, targetCalories - targetProteinG * 4 - targetFatG * 9);
  const targetCarbsG = Math.max(50, Math.round(remainingCalories / 4));

  return {
    targetCalories,
    targetProteinG,
    targetCarbsG,
    targetFatG,
  };
}
