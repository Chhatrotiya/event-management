import { ApiError, configureHttp, http } from '@/common/api/http';

/** Builds a fetch Response for the mock. */
const reply = (status: number, body?: unknown) =>
  Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

type Init = RequestInit & { headers: Record<string, string> };
const fetchMock = vi.fn();
const onAuthLost = vi.fn();
const lastCall = (n = 0) => fetchMock.mock.calls[n] as [string, Init];
const expired = () => reply(401, { error: { message: 'Invalid or expired token' } });

beforeEach(() => {
  fetchMock.mockReset();
  onAuthLost.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  configureHttp({ onAuthLost });
});
afterEach(() => vi.unstubAllGlobals());

describe('http', () => {
  it('sends JSON bodies with the session cookie and the CSRF header, and never a bearer token', async () => {
    fetchMock.mockReturnValueOnce(reply(200, { ok: true }));

    const result = await http<{ ok: boolean }>('/api/things', { method: 'POST', body: { a: 1 } });

    expect(result).toEqual({ ok: true });
    const [url, init] = lastCall();
    expect(url).toBe('/api/things');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.credentials).toBe('include');
    expect(init.headers['X-Requested-With']).toBe('XMLHttpRequest');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.headers.Authorization).toBeUndefined();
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

  describe('session refresh (the refresh token is an httpOnly cookie the page cannot read)', () => {
    it('refreshes once on 401 by calling the refresh endpoint with no token in the body, then retries', async () => {
      fetchMock
        .mockReturnValueOnce(expired())
        .mockReturnValueOnce(reply(204))
        .mockReturnValueOnce(reply(200, { events: [] }));

      const result = await http('/api/events');

      expect(result).toEqual({ events: [] });
      const [refreshUrl, refreshInit] = lastCall(1);
      expect(refreshUrl).toBe('/api/auth/refresh');
      expect(refreshInit.method).toBe('POST');
      expect(refreshInit.body).toBeUndefined();
      expect(refreshInit.credentials).toBe('include');
      expect(refreshInit.headers['X-Requested-With']).toBe('XMLHttpRequest');
      expect(lastCall(2)[0]).toBe('/api/events');
    });

    it('shares ONE refresh between parallel 401s (rotation would otherwise revoke the session)', async () => {
      let refreshed = false;
      fetchMock.mockImplementation((url: string) => {
        if (url === '/api/auth/refresh') {
          refreshed = true;
          return reply(204);
        }
        return refreshed ? reply(200, { ok: url }) : expired();
      });

      const results = await Promise.all([http('/api/a'), http('/api/b'), http('/api/c')]);

      expect(results).toEqual([{ ok: '/api/a' }, { ok: '/api/b' }, { ok: '/api/c' }]);
      expect(fetchMock.mock.calls.filter(([url]) => url === '/api/auth/refresh')).toHaveLength(1);
    });

    it('does not refresh again when another request already refreshed while this one was in flight', async () => {
      let release!: () => void;
      const slow = new Promise<Response>((resolve) => {
        release = () => resolve(new Response(JSON.stringify({ error: { message: 'expired' } }), { status: 401 }));
      });
      let refreshes = 0;
      let sawSlow = false;
      fetchMock.mockImplementation((url: string) => {
        if (url === '/api/auth/refresh') {
          refreshes += 1;
          return reply(204);
        }
        if (url === '/api/slow' && !sawSlow) {
          sawSlow = true;
          return slow;
        }
        if (url === '/api/fast' && refreshes === 0) return expired();
        return reply(200, { ok: url });
      });

      const slowRequest = http('/api/slow');
      await http('/api/fast'); // 401 -> refresh -> retried
      release(); // the old-cookie request now fails with 401 after the session was already refreshed
      expect(await slowRequest).toEqual({ ok: '/api/slow' });
      expect(refreshes).toBe(1);
    });

    it('notifies the app when the refresh itself fails', async () => {
      fetchMock.mockReturnValueOnce(expired()).mockReturnValueOnce(expired());

      const err = await http('/api/events').catch((e) => e);

      expect(err).toMatchObject({ status: 401 });
      expect(onAuthLost).toHaveBeenCalledTimes(1);
    });

    it('does not retry more than once if the retried request is still 401', async () => {
      fetchMock.mockReturnValueOnce(expired()).mockReturnValueOnce(reply(204)).mockReturnValueOnce(expired());

      await expect(http('/api/events')).rejects.toMatchObject({ status: 401 });
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it('does not try to refresh for credential endpoints (wrong password is a plain 401)', async () => {
      fetchMock.mockReturnValueOnce(reply(401, { error: { message: 'Invalid email or password' } }));

      await expect(http('/api/auth/login', { method: 'POST', body: {}, skipAuth: true })).rejects.toMatchObject({
        status: 401,
        message: 'Invalid email or password',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(onAuthLost).not.toHaveBeenCalled();
    });
  });

  it('never writes anything to browser storage', async () => {
    fetchMock.mockReturnValueOnce(expired()).mockReturnValueOnce(reply(204)).mockReturnValueOnce(reply(200, {}));
    await http('/api/events');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
