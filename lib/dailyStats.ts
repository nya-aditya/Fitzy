import { api } from '@/lib/api';
import type { GoalType } from '@/lib/goals';
import { DEFAULT_TIMEZONE } from '@/lib/onboarding';

export interface DailyStatsSummary {
  date: string;
  totals: {
    caloriesConsumed: number;
    proteinConsumedG: number;
    carbsConsumedG: number;
    fatConsumedG: number;
    costConsumedInr: number;
    waterConsumedMl: number;
    workoutCompleted: boolean;
  };
  activeGoal: {
    id: string;
    goalType: GoalType;
    targetCalories: number;
    targetProteinG: number;
    targetCarbsG: number;
    targetFatG: number;
  } | null;
  dailyFoodBudgetInr: number | null;
  remaining: {
    calories: number | null;
    proteinG: number | null;
    carbsG: number | null;
    fatG: number | null;
    budgetInr: number | null;
  };
}

interface DataEnvelope<T> {
  data: T;
}

/**
 * Formats the current instant as YYYY-MM-DD in the given IANA timezone.
 */
export function getLocalDateString(
  timeZone: string = DEFAULT_TIMEZONE,
  instant: Date = new Date(),
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(instant);

    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fallback below if an invalid timezone string is ever encountered.
  }

  return instant.toISOString().slice(0, 10);
}

export async function getDailyStats(date: string): Promise<DailyStatsSummary> {
  const response = await api.get<DataEnvelope<DailyStatsSummary>>(
    `/v1/daily-stats?date=${encodeURIComponent(date)}`,
  );
  return response.data;
}
