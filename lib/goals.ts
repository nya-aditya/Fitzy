import { api } from '@/lib/api';

export type GoalType = 'MUSCLE_GAIN' | 'FAT_LOSS' | 'MAINTENANCE' | 'GENERAL_FITNESS';

export interface Goal {
  id: string;
  goalType: GoalType;
  targetWeightKg: number | null;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  isActive: boolean;
  startedAt: string;
  endedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateGoalPayload {
  goalType: GoalType;
  targetWeightKg?: number | null;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  isActive?: boolean;
}

interface DataEnvelope<T> {
  data: T;
}

interface ListEnvelope<T> {
  data: T[];
  meta: {
    count: number;
  };
}

export async function getGoals(): Promise<Goal[]> {
  const response = await api.get<ListEnvelope<Goal>>('/v1/goals');
  return response.data;
}

export async function getActiveGoal(): Promise<Goal | null> {
  const response = await api.get<DataEnvelope<Goal | null>>('/v1/goals/active');
  return response.data;
}

export async function createGoal(payload: CreateGoalPayload): Promise<Goal> {
  const response = await api.post<DataEnvelope<Goal>>('/v1/goals', payload);
  return response.data;
}
