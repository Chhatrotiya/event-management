import type { User } from '@/modules/auth/auth.types';

export const aliceUser: User = { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' };
export const adminUser: User = { id: 'u2', name: 'Root', email: 'root@example.com', role: 'admin' };
export const tokens = { accessToken: 'AT', refreshToken: 'RT' };
