import { api } from '@/lib/api';

export type MealType = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACK';

export interface FoodLogItem {
  id: string;
  foodId: string | null;
  mealType: MealType;
  quantity: number;
  consumedAt: string;
  loggedDate: string;
  foodNameSnapshot: string;
  servingUnitSnapshot: string;
  caloriesSnapshot: number;
  proteinGSnapshot: number;
  carbsGSnapshot: number;
  fatGSnapshot: number;
  fiberGSnapshot: number | null;
  costInrSnapshot: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFoodLogPayload {
  foodId: string;
  mealType: MealType;
  quantity: number;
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

export async function createFoodLog(payload: CreateFoodLogPayload): Promise<FoodLogItem> {
  const response = await api.post<DataEnvelope<FoodLogItem>>('/v1/food-logs', payload);
  return response.data;
}

export async function listFoodLogs(date: string): Promise<FoodLogItem[]> {
  const response = await api.get<ListEnvelope<FoodLogItem>>(
    `/v1/food-logs?date=${encodeURIComponent(date)}`,
  );
  return response.data;
}

export async function deleteFoodLog(id: string): Promise<{ id: string }> {
  const response = await api.delete<DataEnvelope<{ id: string }>>(
    `/v1/food-logs/${encodeURIComponent(id)}`,
  );
  return response.data;
}
