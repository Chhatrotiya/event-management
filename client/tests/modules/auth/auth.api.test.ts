import { http } from '@/common/api/http';
import { login, logout, me, register } from '@/modules/auth/auth.api';
import { aliceUser, tokens } from '../../utils/fixtures';

vi.mock('@/common/api/http');
const httpMock = vi.mocked(http);

beforeEach(() => vi.resetAllMocks());

describe('auth api', () => {
  it('logs in without bearer auth or refresh handling', async () => {
    httpMock.mockResolvedValue({ user: aliceUser, ...tokens });
    await login('a@b.co', 'pw');
    expect(httpMock).toHaveBeenCalledWith('/api/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'pw' }, skipAuth: true });
  });

  it('registers without bearer auth', async () => {
    httpMock.mockResolvedValue({ user: aliceUser, ...tokens });
    await register('Alice', 'a@b.co', 'password1');
    expect(httpMock).toHaveBeenCalledWith('/api/auth/register', { method: 'POST', body: { name: 'Alice', email: 'a@b.co', password: 'password1' }, skipAuth: true });
  });

  it('logs out by sending the refresh token', async () => {
    await logout('RT');
    expect(httpMock).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST', body: { refreshToken: 'RT' }, skipAuth: true });
  });

  it('loads the current user with the access token', async () => {
    httpMock.mockResolvedValue({ user: aliceUser });
    expect(await me()).toEqual(aliceUser);
    expect(httpMock).toHaveBeenCalledWith('/api/auth/me');
  });
});