import { apiUrl } from '@/common/config/env';

afterEach(() => vi.unstubAllEnvs());

describe('apiUrl', () => {
  it('keeps relative /api paths when VITE_API_URL is empty', () => {
    vi.stubEnv('VITE_API_URL', '');
    expect(apiUrl('/api/events')).toBe('/api/events');
  });

  it('prefixes the configured base URL and ignores trailing slashes', () => {
    vi.stubEnv('VITE_API_URL', 'https://api.example.com/');
    expect(apiUrl('/api/events')).toBe('https://api.example.com/api/events');
  });
});
