import { api } from '@/lib/api';
import type { DietType } from '@/lib/profile';

export interface FoodItem {
  id: string;
  name: string;
  category: string | null;
  servingSize: number;
  servingUnit: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number | null;
  estimatedCostInr: number | null;
  dietType: DietType | null;
  source: string;
  provider: string | null;
  providerFoodId: string | null;
}

export interface ListFoodsParams {
  search?: string;
  category?: string;
  dietType?: DietType;
  maxCostInr?: number;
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

export async function listFoods(params: ListFoodsParams = {}): Promise<FoodItem[]> {
  const query = new URLSearchParams();

  if (params.search && params.search.trim().length > 0) {
    query.set('search', params.search.trim());
  }
  if (params.category) {
    query.set('category', params.category);
  }
  if (params.dietType) {
    query.set('dietType', params.dietType);
  }
  if (params.maxCostInr !== undefined) {
    query.set('maxCostInr', String(params.maxCostInr));
  }

  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await api.get<ListEnvelope<FoodItem>>(`/v1/foods${suffix}`);
  return response.data;
}

export async function getFoodById(id: string): Promise<FoodItem> {
  const response = await api.get<DataEnvelope<FoodItem>>(`/v1/foods/${encodeURIComponent(id)}`);
  return response.data;
}
