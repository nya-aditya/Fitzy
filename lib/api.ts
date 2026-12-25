import { getApiBaseUrl } from '@/lib/config';

export interface ApiErrorDetail {
  source?: string;
  field?: string;
  message: string;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];
  public readonly isNetworkError: boolean;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.isNetworkError = params.isNetworkError ?? false;
  }
}

type TokenGetter = () => Promise<string | null>;
type UnauthorizedHandler = () => Promise<void> | void;

let tokenGetter: TokenGetter = async () => null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Registers token retrieval and 401 session-expiry handling centrally so
 * individual screens never manually manage Authorization headers or logouts.
 */
export function configureApiAuth(config: {
  getToken: TokenGetter;
  onUnauthorized?: UnauthorizedHandler;
}): void {
  tokenGetter = config.getToken;
  unauthorizedHandler = config.onUnauthorized ?? null;
}

export interface RequestOptions {
  auth?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface BackendErrorPayload {
  error?: {
    code?: unknown;
    message?: unknown;
    details?: unknown;
  };
}

function isDetailArray(value: unknown): value is ApiErrorDetail[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { message?: unknown }).message === 'string',
    )
  );
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const shouldAuth = options.auth !== false;
  let baseUrl: string;

  try {
    baseUrl = getApiBaseUrl();
  } catch (err) {
    throw new ApiError({
      status: 0,
      code: 'CONFIG_ERROR',
      message: err instanceof Error ? err.message : 'Backend URL is not configured.',
      isNetworkError: true,
    });
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...options.headers,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let attachedToken = false;
  if (shouldAuth) {
    const token = await tokenGetter();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      attachedToken = true;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${normalizedPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: options.signal,
    });
  } catch {
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Unable to reach Fitzy servers. Check your connection and try again.',
      isNetworkError: true,
    });
  }

  const rawText = await response.text();
  let parsed: unknown = null;

  if (rawText.length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new ApiError({
        status: response.status,
        code: 'INVALID_RESPONSE',
        message: 'Received an unexpected response from the server.',
      });
    }
  }

  if (!response.ok) {
    const errorObj = (parsed as BackendErrorPayload | null)?.error;
    const code = typeof errorObj?.code === 'string' ? errorObj.code : `HTTP_${response.status}`;
    const message =
      typeof errorObj?.message === 'string'
        ? errorObj.message
        : response.status >= 500
          ? 'The server ran into an issue. Please try again shortly.'
          : 'Request failed. Please check your input and try again.';
    const details = isDetailArray(errorObj?.details) ? errorObj.details : undefined;

    if (response.status === 401 && shouldAuth && attachedToken) {
      await unauthorizedHandler?.();
    }

    throw new ApiError({
      status: response.status,
      code,
      message,
      details,
    });
  }

  return parsed as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>('DELETE', path, undefined, options),
};

/**
 * Formats an ApiError (or unexpected error) into a concise user-facing message.
 */
export function getUserFriendlyErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const firstDetail = err.details?.[0]?.message;
    if (err.code === 'VALIDATION_ERROR' && firstDetail) {
      return firstDetail;
    }
    return err.message;
  }

  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }

  return 'Something went wrong. Please try again.';
}
