import { api } from '@/lib/api';

export type ExerciseCategory = 'STRENGTH' | 'BODYWEIGHT' | 'CARDIO' | 'MOBILITY' | 'CORE';

export interface ExerciseItem {
  id: string;
  name: string;
  category: ExerciseCategory;
  muscleGroup: string;
  equipment: string | null;
  description: string | null;
}

export interface ListExercisesParams {
  search?: string;
  category?: ExerciseCategory;
  muscleGroup?: string;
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

export async function listExercises(
  params: ListExercisesParams = {},
): Promise<ExerciseItem[]> {
  const query = new URLSearchParams();

  if (params.search && params.search.trim().length > 0) {
    query.set('search', params.search.trim());
  }
  if (params.category) {
    query.set('category', params.category);
  }
  if (params.muscleGroup && params.muscleGroup.trim().length > 0) {
    query.set('muscleGroup', params.muscleGroup.trim());
  }

  const suffix = query.toString() ? `?${query.toString()}` : '';
  const response = await api.get<ListEnvelope<ExerciseItem>>(`/v1/exercises${suffix}`);
  return response.data;
}

export async function getExerciseById(id: string): Promise<ExerciseItem> {
  const response = await api.get<DataEnvelope<ExerciseItem>>(
    `/v1/exercises/${encodeURIComponent(id)}`,
  );
  return response.data;
}
