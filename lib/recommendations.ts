import { api } from '@/lib/api';

export type RecommendationActionType = 'SETUP' | 'WORKOUT' | 'EAT' | 'BUDGET' | 'INFO';
export type RecommendationPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface CurrentRecommendation {
  actionType: RecommendationActionType;
  type: string | null;
  title: string;
  reason: string;
  priority: RecommendationPriority;
  evaluatedRule: string;
  date: string;
}

interface DataEnvelope<T> {
  data: T;
}

export async function getCurrentRecommendation(): Promise<CurrentRecommendation> {
  const response = await api.get<DataEnvelope<CurrentRecommendation>>(
    '/v1/recommendations/now',
  );
  return response.data;
}
