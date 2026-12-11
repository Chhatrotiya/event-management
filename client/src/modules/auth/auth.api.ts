import { http } from '@/common/api/http';
import type { AuthResult, User } from './auth.types';

/** Calls to the server's /api/auth endpoints. Sessions are httpOnly cookies; credential endpoints skip refresh-on-401. */
export const login = (email: string, password: string) =>
  http<AuthResult>('/api/auth/login', { method: 'POST', body: { email, password }, skipAuth: true });

export const register = (name: string, email: string, password: string) =>
  http<AuthResult>('/api/auth/register', { method: 'POST', body: { name, email, password }, skipAuth: true });

/** The refresh token travels in its httpOnly cookie; the server revokes it and clears both cookies. */
export const logout = () => http<void>('/api/auth/logout', { method: 'POST', skipAuth: true });

export const me = async () => (await http<{ user: User }>('/api/auth/me')).user;
