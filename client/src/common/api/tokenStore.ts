const STORAGE_KEY = 'eventful.tokens';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * Keeps the JWT pair in localStorage so a session survives page reloads.
 * Trade-off: localStorage is readable by any script on the page (XSS), which is why the access
 * token is short-lived (2h) and refresh tokens are rotated by the server.
 */
export const tokenStore = {
  get(): TokenPair | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TokenPair) : null;
    } catch {
      return null; // corrupted value: behave as logged out
    }
  },
  set(tokens: TokenPair): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens));
  },
  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  },
};
