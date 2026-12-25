import { api } from '@/lib/api';
import type { ExerciseCategory } from '@/lib/exercises';

export type WorkoutStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface WorkoutSummary {
  id: string;
  name: string;
  workoutType: string | null;
  startedAt: string;
  completedAt: string | null;
  durationMinutes: number | null;
  status: WorkoutStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSetItem {
  id: string;
  workoutId: string;
  exerciseId: string;
  setNumber: number;
  reps: number | null;
  weightKg: number | null;
  durationSeconds: number | null;
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
  exercise: {
    id: string;
    name: string;
    category: ExerciseCategory;
    muscleGroup: string;
    equipment: string | null;
  };
}

export interface WorkoutDetail extends WorkoutSummary {
  sets: WorkoutSetItem[];
}

export interface CreateWorkoutPayload {
  name: string;
  workoutType?: string | null;
  status?: WorkoutStatus;
  notes?: string | null;
}

export interface AddWorkoutSetPayload {
  exerciseId: string;
  setNumber: number;
  reps?: number | null;
  weightKg?: number | null;
  durationSeconds?: number | null;
  isCompleted?: boolean;
}

export interface CompleteWorkoutPayload {
  durationMinutes?: number | null;
  notes?: string | null;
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

export async function createWorkout(
  payload: CreateWorkoutPayload,
): Promise<WorkoutSummary> {
  const response = await api.post<DataEnvelope<WorkoutSummary>>('/v1/workouts', payload);
  return response.data;
}

export async function listWorkouts(date: string): Promise<WorkoutSummary[]> {
  const response = await api.get<ListEnvelope<WorkoutSummary>>(
    `/v1/workouts?date=${encodeURIComponent(date)}`,
  );
  return response.data;
}

export async function getWorkoutById(id: string): Promise<WorkoutDetail> {
  const response = await api.get<DataEnvelope<WorkoutDetail>>(
    `/v1/workouts/${encodeURIComponent(id)}`,
  );
  return response.data;
}

export async function addWorkoutSet(
  workoutId: string,
  payload: AddWorkoutSetPayload,
): Promise<WorkoutSetItem> {
  const response = await api.post<DataEnvelope<WorkoutSetItem>>(
    `/v1/workouts/${encodeURIComponent(workoutId)}/sets`,
    payload,
  );
  return response.data;
}

export async function completeWorkout(
  workoutId: string,
  payload: CompleteWorkoutPayload = {},
): Promise<WorkoutSummary> {
  const response = await api.patch<DataEnvelope<WorkoutSummary>>(
    `/v1/workouts/${encodeURIComponent(workoutId)}/complete`,
    payload,
  );
  return response.data;
}

export async function deleteWorkout(id: string): Promise<{ id: string }> {
  const response = await api.delete<DataEnvelope<{ id: string }>>(
    `/v1/workouts/${encodeURIComponent(id)}`,
  );
  return response.data;
}
