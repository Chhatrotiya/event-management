# Deploying to Vercel

Both apps deploy as two separate Vercel projects from the same GitHub repo. The backend runs as a
serverless function; the frontend is a static Vite build that also proxies `/api` to the backend.

| Project  | Root Directory | Preset | Build / output |
|----------|----------------|--------|----------------|
| Backend  | `server`       | **Other** (not Express) | the `npm run build` script runs `tsc`; output directory `public` (set in `server/vercel.json`) |
| Frontend | `client`       | Vite   | `npm run build` -> `dist` |

## Why the frontend proxies `/api`

Auth cookies are `HttpOnly; SameSite=Strict; Secure`, and the client calls relative `/api/...` paths. On two
different `*.vercel.app` domains the browser would not send the cookies and every request after login would
be a 401. `client/vercel.json` rewrites `/api/*` to the backend, so the browser only ever talks to the
frontend's origin and the cookies stay first-party. No CORS is involved in this setup: the backend is called
server-to-server, and the `cors` middleware only adds headers (it never rejects a request). Protection comes
from the cookies, the `X-Requested-With` CSRF check and the JWT checks.

## Files

| File | Purpose |
|------|---------|
| `server/api/index.ts` | Serverless entry: wraps the Express app and caches the MongoDB connection across warm invocations |
| `server/vercel.json` | `outputDirectory: public` and rewrites `/api/*` to the function |
| `server/public/index.html` | Placeholder static output (Vercel requires an output directory after the build script) |
| `client/vercel.json` | Rewrites `/api/*` to the backend URL, and every other route to `index.html` (fixes 404 on refresh / deep links) |
| `client/public/.htaccess` | The same single-page-app fallback for Apache hosts (Vercel ignores it) |
| `client/.env.example` | Optional client variables (see below) |

## Steps

1. **Database:** create a MongoDB Atlas cluster and a database user; under Network Access allow `0.0.0.0/0`
   (Vercel's IP addresses change); copy the connection string.
2. **Backend project:** import the repo, Root Directory `server`, preset **Other**, leave build / output /
   install empty. Environment variables:

   | Name | Value |
   |------|-------|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | Atlas connection string, ending in the database name |
   | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | two different long random strings |
   | `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | `2h`, `7d` |
   | `CORS_ORIGIN` | the frontend URL, `https://<frontend>.vercel.app` |

   Check `https://<backend>.vercel.app/api/health` returns `{"status":"ok"}`.
3. **Frontend project:** put the real backend URL in `client/vercel.json`, push, then import the repo with
   Root Directory `client` and the Vite preset. **No environment variables are needed.**
4. **One-time database setup,** run locally with the Atlas URI in `server/.env`:
   `npm run db:migrate` then `npm run db:seed-admin`.
5. **Test:** register or sign in, open a deep link such as `/events/<id>` and refresh the page.

## Environment variables

**Backend (Vercel project settings):** see the table in step 2. `ADMIN_*` values are only read by
`npm run db:seed-admin` on your machine and are not needed on Vercel.

**Frontend (`client/.env`, see `client/.env.example`):**

| Variable | Used by | Default | On Vercel |
|----------|---------|---------|-----------|
| `VITE_API_URL` | browser bundle, via `apiUrl()` in `src/common/config/env.ts` | empty: relative `/api` paths | leave unset |
| `API_PROXY_TARGET` | Vite dev server only (`npm run dev`) | `http://localhost:4000` | ignored |

Only variables starting with `VITE_` reach the browser, so never put a secret in the client env. Setting
`VITE_API_URL` makes the browser call that origin directly, which breaks the `SameSite=Strict` cookies unless
you also change them to `SameSite=None; Secure` and set `CORS_ORIGIN` exactly.

## Troubleshooting

- **`No Output Directory named "public" found`:** Vercel runs the `build` script and then needs an output
  directory; `server/vercel.json` points it at `server/public`.
- **Wrong preset:** with the *Express* preset Vercel looks for an exported app entry; `src/server.ts` starts its
  own listener, so use **Other**.
- **404 on refresh or deep links (frontend):** the SPA rewrite in `client/vercel.json` is missing or the Root
  Directory is not `client`.
- **Everything is 401 after login:** the frontend is calling the backend's domain directly instead of through
  the `/api` rewrite.
- **Backend 500s / timeouts:** check `MONGODB_URI` and that Atlas Network Access allows `0.0.0.0/0`.
