import { AUTH_API_PREFIX } from '../config/api';
import { parseApiError } from '../services/apiClient';

export type ClientProfile = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
};

type Request = (path: string, init?: RequestInit) => Promise<Response>;
type ProfileUpdate = Pick<ClientProfile, 'firstName' | 'lastName'>;

const PROFILE_URL = `${AUTH_API_PREFIX}/me`;
const jsonHeaders = { 'Content-Type': 'application/json' };

export async function fetchClientProfile(request: Request, signal: AbortSignal): Promise<ClientProfile> {
  const response = await request(PROFILE_URL, { signal });
  if (!response.ok) throw await parseApiError(response);
  return response.json();
}

export async function updateClientProfile(request: Request, update: ProfileUpdate): Promise<ClientProfile> {
  const response = await request(PROFILE_URL, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(update),
  });
  if (!response.ok) throw await parseApiError(response);
  return response.json();
}

export async function changeClientPassword(request: Request, currentPassword: string, newPassword: string) {
  const response = await request(`${PROFILE_URL}/password`, {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!response.ok) throw await parseApiError(response);
}
