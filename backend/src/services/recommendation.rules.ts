import {
  GoalType,
  RecommendationPriority,
  RecommendationType,
} from '../generated/prisma/client.js';
import type { CurrentDayState } from './recommendationState.service.js';

export type RecommendationActionType = 'SETUP' | 'WORKOUT' | 'EAT' | 'BUDGET' | 'INFO';

export type EvaluatedRule =
  | 'SETUP_PROFILE'
  | 'SETUP_GOAL'
  | 'WORKOUT_NOT_COMPLETED'
  | 'PROTEIN_DEFICIT'
  | 'CALORIES_BELOW_TARGET'
  | 'BUDGET_OVER'
  | 'BUDGET_LOW'
  | 'ON_TRACK';

export interface RecommendationResult {
  actionType: RecommendationActionType;
  type: RecommendationType | null;
  title: string;
  reason: string;
  priority: RecommendationPriority;
  evaluatedRule: EvaluatedRule;
  date: string;
}

const PROTEIN_DEFICIT_THRESHOLD_G = 15;
const CALORIE_DEFICIT_THRESHOLD_KCAL = 300;
const BUDGET_LOW_RATIO = 0.3;

const GOAL_LABELS: Record<GoalType, string> = {
  [GoalType.MUSCLE_GAIN]: 'muscle gain',
  [GoalType.FAT_LOSS]: 'fat loss',
  [GoalType.MAINTENANCE]: 'maintenance',
  [GoalType.GENERAL_FITNESS]: 'general fitness',
};

function roundWhole(value: number): number {
  return Math.round(value);
}

/**
 * Pure, deterministic rule engine answering "What should I do now?"
 *
 * Rules are evaluated in strict priority order:
 *   1. Missing critical profile fields (height / weight)
 *   2. Missing active goal
 *   3. Workout not completed today
 *   4. Meaningful protein deficit (>= 15g remaining)
 *   5. Meaningful calorie deficit (>= 300 kcal remaining)
 *   6. Budget warning (over budget or <= 30% remaining when budget is configured)
 *   7. Positive on-track fallback
 *
 * Same input state always produces the exact same output.
 */
export function evaluateRecommendation(state: CurrentDayState): RecommendationResult {
  // 1. Setup: profile missing critical body data
  if (!state.profile || state.profile.heightCm === null || state.profile.weightKg === null) {
    return {
      actionType: 'SETUP',
      type: null,
      title: 'Complete your profile',
      reason: 'Add your height and weight so Fitzy can personalize your daily recommendations.',
      priority: RecommendationPriority.HIGH,
      evaluatedRule: 'SETUP_PROFILE',
      date: state.currentDate,
    };
  }

  // 2. Setup: active goal missing
  if (!state.activeGoal) {
    return {
      actionType: 'SETUP',
      type: null,
      title: 'Set a fitness goal',
      reason: 'Choose a goal and daily targets so Fitzy knows what to prioritize today.',
      priority: RecommendationPriority.HIGH,
      evaluatedRule: 'SETUP_GOAL',
      date: state.currentDate,
    };
  }

  const goal = state.activeGoal;
  const stats = state.dailyStats;
  const goalLabel = GOAL_LABELS[goal.goalType];

  // 3. Workout not completed today
  if (!state.hasCompletedWorkoutToday) {
    return {
      actionType: 'WORKOUT',
      type: RecommendationType.COMPLETE_WORKOUT,
      title: "Complete today's workout",
      reason: `You haven't completed a workout today and your current goal is ${goalLabel}.`,
      priority: RecommendationPriority.HIGH,
      evaluatedRule: 'WORKOUT_NOT_COMPLETED',
      date: state.currentDate,
    };
  }

  // 4. Meaningful protein deficit (never contradicts calorie target)
  if (
    state.remaining.proteinG !== null &&
    state.remaining.proteinG >= PROTEIN_DEFICIT_THRESHOLD_G
  ) {
    const consumedP = roundWhole(stats.proteinConsumedG);
    const targetP = roundWhole(goal.targetProteinG);
    const leftP = roundWhole(state.remaining.proteinG);
    const atOrOverCalories = stats.caloriesConsumed >= goal.targetCalories;

    if (atOrOverCalories) {
      return {
        actionType: 'EAT',
        type: RecommendationType.INCREASE_PROTEIN,
        title: 'Choose a lean protein option',
        reason: `You have consumed ${consumedP}g of your ${targetP}g protein target (${leftP}g left) and you are already at your ${roundWhole(goal.targetCalories)} kcal target.`,
        priority: RecommendationPriority.MEDIUM,
        evaluatedRule: 'PROTEIN_DEFICIT',
        date: state.currentDate,
      };
    }

    return {
      actionType: 'EAT',
      type: RecommendationType.INCREASE_PROTEIN,
      title: 'Eat a protein-rich meal',
      reason: `You have consumed ${consumedP}g of protein and your target is ${targetP}g (${leftP}g left).`,
      priority: RecommendationPriority.HIGH,
      evaluatedRule: 'PROTEIN_DEFICIT',
      date: state.currentDate,
    };
  }

  // 5. Meaningful calorie deficit (never triggers when at or above target)
  if (
    state.remaining.calories !== null &&
    state.remaining.calories >= CALORIE_DEFICIT_THRESHOLD_KCAL
  ) {
    const consumedKcal = roundWhole(stats.caloriesConsumed);
    const targetKcal = roundWhole(goal.targetCalories);
    const leftKcal = roundWhole(state.remaining.calories);

    return {
      actionType: 'EAT',
      type: RecommendationType.STAY_WITHIN_CALORIES,
      title: 'Eat a balanced meal',
      reason: `You have consumed ${consumedKcal} kcal out of your ${targetKcal} kcal target (${leftKcal} kcal left today).`,
      priority: RecommendationPriority.MEDIUM,
      evaluatedRule: 'CALORIES_BELOW_TARGET',
      date: state.currentDate,
    };
  }

  // 6. Food budget awareness (only when a positive daily budget is configured)
  const budget = state.profile.dailyFoodBudgetInr;
  const remainingBudget = state.remaining.budgetInr;
  if (budget !== null && budget > 0 && remainingBudget !== null) {
    if (remainingBudget < 0) {
      return {
        actionType: 'BUDGET',
        type: RecommendationType.BUDGET_FOOD,
        title: "You're over today's food budget",
        reason: `You have spent ₹${roundWhole(stats.costConsumedInr)} today against your ₹${budget} daily food budget.`,
        priority: RecommendationPriority.LOW,
        evaluatedRule: 'BUDGET_OVER',
        date: state.currentDate,
      };
    }

    if (remainingBudget <= budget * BUDGET_LOW_RATIO) {
      return {
        actionType: 'BUDGET',
        type: RecommendationType.BUDGET_FOOD,
        title: "Stay within today's food budget",
        reason: `You have ₹${roundWhole(remainingBudget)} remaining out of your ₹${budget} daily food budget.`,
        priority: RecommendationPriority.LOW,
        evaluatedRule: 'BUDGET_LOW',
        date: state.currentDate,
      };
    }
  }

  // 7. On-track fallback
  return {
    actionType: 'INFO',
    type: RecommendationType.RECOVER,
    title: "You're on track",
    reason: `Workout completed and nutrition is on track today (${roundWhole(stats.proteinConsumedG)}g protein, ${roundWhole(stats.caloriesConsumed)} kcal).`,
    priority: RecommendationPriority.LOW,
    evaluatedRule: 'ON_TRACK',
    date: state.currentDate,
  };
}
