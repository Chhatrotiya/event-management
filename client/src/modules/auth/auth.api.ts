import { http } from '@/common/api/http';
import type { AuthResult, User } from './auth.types';

/** Calls to the server's /api/auth endpoints. Credential endpoints skip bearer auth and refresh. */
export const login = (email: string, password: string) =>
  http<AuthResult>('/api/auth/login', { method: 'POST', body: { email, password }, skipAuth: true });

export const register = (name: string, email: string, password: string) =>
  http<AuthResult>('/api/auth/register', { method: 'POST', body: { name, email, password }, skipAuth: true });

export const logout = (refreshToken: string) =>
  http<void>('/api/auth/logout', { method: 'POST', body: { refreshToken }, skipAuth: true });

export const me = async () => (await http<{ user: User }>('/api/auth/me')).user;
