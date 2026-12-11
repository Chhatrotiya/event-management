export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
}
