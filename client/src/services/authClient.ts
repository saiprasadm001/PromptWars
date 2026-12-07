import type { AuthStatusResponse, AuthUser } from '../../../shared/types.js';
import { apiFetch } from './apiClient.js';

export function fetchAuthMe(): Promise<AuthStatusResponse> {
  return apiFetch<AuthStatusResponse>('/api/auth/me');
}

export async function registerBusiness(input: {
  businessName: string;
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await apiFetch<{ user: AuthUser }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function loginBusiness(input: {
  email: string;
  password: string;
}): Promise<AuthUser> {
  const res = await apiFetch<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function logoutBusiness(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
  });
}
