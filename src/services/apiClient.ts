import { API_BASE_URL } from '../config/api';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function parseApiError(response: Response): Promise<ApiError> {
  let message = `La requête a échoué (${response.status}).`;

  try {
    const body = await response.json();
    message = body.detail ?? body.title ?? body.message ?? message;

    if (body.errors && typeof body.errors === 'object') {
      const firstError = Object.values(body.errors).flat()[0];
      if (typeof firstError === 'string') message = firstError;
    }
  } catch {
    // Some API errors have an empty body.
  }

  return new ApiError(message, response.status);
}

export async function authRequest<T>(path: string, body: unknown): Promise<T | undefined> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) throw await parseApiError(response);
  if (response.status === 204 || response.status === 202) return undefined;
  return response.json() as Promise<T>;
}

export async function apiFetch(
  path: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...init.headers,
      Authorization: `Bearer ${accessToken}`,
    },
  });
}
