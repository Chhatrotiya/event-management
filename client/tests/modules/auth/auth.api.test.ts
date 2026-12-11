import { http } from '@/common/api/http';
import { login, logout, me, register } from '@/modules/auth/auth.api';
import { aliceUser } from '../../utils/fixtures';

vi.mock('@/common/api/http');
const httpMock = vi.mocked(http);

beforeEach(() => vi.resetAllMocks());

describe('auth api', () => {
  it('logs in without bearer auth or refresh handling', async () => {
    httpMock.mockResolvedValue({ user: aliceUser });
    await login('a@b.co', 'pw');
    expect(httpMock).toHaveBeenCalledWith('/api/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'pw' }, skipAuth: true });
  });

  it('registers without bearer auth', async () => {
    httpMock.mockResolvedValue({ user: aliceUser });
    await register('Alice', 'a@b.co', 'password1');
    expect(httpMock).toHaveBeenCalledWith('/api/auth/register', { method: 'POST', body: { name: 'Alice', email: 'a@b.co', password: 'password1' }, skipAuth: true });
  });

  it('logs out with no body: the refresh token travels in its httpOnly cookie', async () => {
    await logout();
    expect(httpMock).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST', skipAuth: true });
  });

  it('loads the current user using the session cookie', async () => {
    httpMock.mockResolvedValue({ user: aliceUser });
    expect(await me()).toEqual(aliceUser);
    expect(httpMock).toHaveBeenCalledWith('/api/auth/me');
  });
});