/**
 * Central, typed access to the client's environment variables (see client/.env.example).
 *
 * VITE_API_URL is empty by default, so requests go to relative /api paths on the page's own origin:
 * the Vite dev proxy handles that locally and the /api rewrite in vercel.json handles it on Vercel,
 * which keeps the SameSite=Strict auth cookies first-party. Only set it to call a backend on another
 * origin directly (that also needs SameSite=None cookies and a matching CORS_ORIGIN on the server).
 */
export function apiUrl(path: string): string {
  const base = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
  return `${base}${path}`;
}
