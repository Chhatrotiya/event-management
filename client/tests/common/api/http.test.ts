import { ApiError, configureHttp, http } from '@/common/api/http';
import { tokenStore } from '@/common/api/tokenStore';

/** Builds a fetch Response-like object for the mock. */
const reply = (status: number, body?: unknown) =>
  Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const fetchMock = vi.fn();
const onAuthLost = vi.fn();
const lastCall = (n = 0) => fetchMock.mock.calls[n] as [string, RequestInit & { headers: Record<string, string> }];

beforeEach(() => {
  fetchMock.mockReset();
  onAuthLost.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  configureHttp({ onAuthLost });
});
afterEach(() => vi.unstubAllGlobals());

describe('http', () => {
  it('sends JSON bodies and the bearer access token', async () => {
    tokenStore.set({ accessToken: 'AT', refreshToken: 'RT' });
    fetchMock.mockReturnValueOnce(reply(200, { ok: true }));

    const result = await http<{ ok: boolean }>('/api/things', { method: 'POST', body: { a: 1 } });

    expect(result).toEqual({ ok: true });
    const [url, init] = lastCall();
    expect(url).toBe('/api/things');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.headers.Authorization).toBe('Bearer AT');
    expect(init.headers['Content-Type']).toBe('application/json');
  });

  it('omits Authorization when there is no token', async () => {
    fetchMock.mockReturnValueOnce(reply(200, {}));
    await http('/api/things');
    expect(lastCall()[1].headers.Authorization).toBeUndefined();
  });

  it('returns undefined for 204 responses', async () => {
    fetchMock.mockReturnValueOnce(reply(204));
    expect(await http('/api/things', { method: 'DELETE' })).toBeUndefined();
  });

  it('throws ApiError carrying the server message, status and details', async () => {
    const details = [{ field: 'tickets', message: 'Tickets must be at least 1' }];
    fetchMock.mockReturnValueOnce(reply(400, { error: { message: 'Validation failed', details } }));

    const err = await http('/api/x').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, message: 'Validation failed', details });
  });

  it('falls back to a generic message when the server is unreachable', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const err = (await http('/api/x').catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toMatch(/could not reach the server/i);
  });

  describe('token refresh', () => {
    it('refreshes once on 401, stores the new pair and retries the request', async () => {
      tokenStore.set({ accessToken: 'OLD', refreshToken: 'RT1' });
      fetchMock
        .mockReturnValueOnce(reply(401, { error: { message: 'Invalid or expired token' } }))
        .mockReturnValueOnce(reply(200, { accessToken: 'NEW', refreshToken: 'RT2' }))
        .mockReturnValueOnce(reply(200, { events: [] }));

      const result = await http('/api/events');

      expect(result).toEqual({ events: [] });
      expect(lastCall(1)[0]).toBe('/api/auth/refresh');
      expect(lastCall(1)[1].body).toBe('{"refreshToken":"RT1"}');
      expect(lastCall(2)[1].headers.Authorization).toBe('Bearer NEW');
      expect(tokenStore.get()).toEqual({ accessToken: 'NEW', refreshToken: 'RT2' });
    });

    it('shares ONE refresh between parallel 401s (rotation would otherwise revoke the session)', async () => {
      tokenStore.set({ accessToken: 'OLD', refreshToken: 'RT1' });
      fetchMock.mockImplementation((url: string, init: { headers: Record<string, string> }) => {
        if (url === '/api/auth/refresh') return reply(200, { accessToken: 'NEW', refreshToken: 'RT2' });
        return init.headers.Authorization === 'Bearer NEW' ? reply(200, { ok: url }) : reply(401, { error: { message: 'expired' } });
      });

      const results = await Promise.all([http('/api/a'), http('/api/b'), http('/api/c')]);

      expect(results).toEqual([{ ok: '/api/a' }, { ok: '/api/b' }, { ok: '/api/c' }]);
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
    });

    it('clears tokens and notifies when the refresh itself fails', async () => {
      tokenStore.set({ accessToken: 'OLD', refreshToken: 'RT1' });
      fetchMock
        .mockReturnValueOnce(reply(401, { error: { message: 'expired' } }))
        .mockReturnValueOnce(reply(401, { error: { message: 'Invalid or expired token' } }));

      const err = await http('/api/events').catch((e) => e);

      expect(err).toMatchObject({ status: 401 });
      expect(tokenStore.get()).toBeNull();
      expect(onAuthLost).toHaveBeenCalledTimes(1);
    });

    it('does not retry more than once if the retried request is still 401', async () => {
      tokenStore.set({ accessToken: 'OLD', refreshToken: 'RT1' });
      fetchMock
        .mockReturnValueOnce(reply(401, { error: { message: 'no' } }))
        .mockReturnValueOnce(reply(200, { accessToken: 'NEW', refreshToken: 'RT2' }))
        .mockReturnValueOnce(reply(401, { error: { message: 'still no' } }));

      await expect(http('/api/events')).rejects.toMatchObject({ status: 401 });
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('does not try to refresh for credential endpoints (wrong password is a plain 401)', async () => {
      tokenStore.set({ accessToken: 'AT', refreshToken: 'RT' });
      fetchMock.mockReturnValueOnce(reply(401, { error: { message: 'Invalid email or password' } }));

      await expect(http('/api/auth/login', { method: 'POST', body: {}, skipAuth: true })).rejects.toMatchObject({
        status: 401,
        message: 'Invalid email or password',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(onAuthLost).not.toHaveBeenCalled();
    });

    it('fails straight away on 401 when there is no refresh token', async () => {
      fetchMock.mockReturnValueOnce(reply(401, { error: { message: 'Authentication required' } }));
      await expect(http('/api/events')).rejects.toMatchObject({ status: 401 });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });
});

describe('tokenStore', () => {
  it('persists tokens in localStorage and clears them', () => {
    expect(tokenStore.get()).toBeNull();
    tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
    expect(tokenStore.get()).toEqual({ accessToken: 'a', refreshToken: 'r' });
    tokenStore.clear();
    expect(tokenStore.get()).toBeNull();
  });

  it('ignores corrupted storage', () => {
    localStorage.setItem('eventful.tokens', '{not json');
    expect(tokenStore.get()).toBeNull();
  });
});

