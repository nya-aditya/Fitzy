import { api } from '@/lib/api';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
export type ActivityLevel = 'SEDENTARY' | 'LIGHT' | 'MODERATE' | 'ACTIVE' | 'VERY_ACTIVE';
export type DietType = 'VEGETARIAN' | 'EGGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN';

export interface Profile {
  id: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  heightCm: number | null;
  weightKg: number | null;
  activityLevel: ActivityLevel;
  dietType: DietType | null;
  hasMessAccess: boolean;
  dailyFoodBudgetInr: number | null;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertProfilePayload {
  name?: string;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  heightCm?: number | null;
  weightKg?: number | null;
  activityLevel?: ActivityLevel;
  dietType?: DietType | null;
  hasMessAccess?: boolean;
  dailyFoodBudgetInr?: number | null;
  timezone?: string;
}

interface DataEnvelope<T> {
  data: T;
}

export async function getProfile(): Promise<Profile | null> {
  const response = await api.get<DataEnvelope<Profile | null>>('/v1/profile');
  return response.data;
}

export async function saveProfile(payload: UpsertProfilePayload): Promise<Profile> {
  const response = await api.put<DataEnvelope<Profile>>('/v1/profile', payload);
  return response.data;
}
