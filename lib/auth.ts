import { api } from '@/lib/api';
import {
  getStoredToken,
  removeStoredToken,
  setStoredToken,
} from '@/lib/tokenStorage';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  name?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthResult {
  user: AuthUser;
  token: string;
}

interface DataEnvelope<T> {
  data: T;
}

export async function register(payload: RegisterPayload): Promise<AuthResult> {
  const response = await api.post<DataEnvelope<AuthResult>>(
    '/v1/auth/register',
    payload,
    { auth: false },
  );

  await setStoredToken(response.data.token);
  return response.data;
}

export async function login(payload: LoginPayload): Promise<AuthResult> {
  const response = await api.post<DataEnvelope<AuthResult>>(
    '/v1/auth/login',
    payload,
    { auth: false },
  );

  await setStoredToken(response.data.token);
  return response.data;
}

export async function getCurrentUser(): Promise<AuthUser> {
  const response = await api.get<DataEnvelope<AuthUser>>('/v1/auth/me');
  return response.data;
}

export async function logout(): Promise<void> {
  await removeStoredToken();
}

export { getStoredToken };
