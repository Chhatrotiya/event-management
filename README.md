# Event Ticket Booking System

Full-stack monorepo (Express + TypeScript, React + TypeScript, MongoDB).

| Folder    | Purpose                                   |
|-----------|-------------------------------------------|
| `server/` | REST API (Express, TypeScript, MongoDB)   |
| `client/` | Single-page app (React, TypeScript, Tailwind) |
| `docs/`   | Design notes, API docs, test reports      |
| `prompts/`| AI chat history, unmodified               |

> Work in progress. Full setup instructions, screenshots, test report and the
> "My AI Usage" section will be added as the project develops.

## Running the server

Requires Node 20+ and a local MongoDB (`mongodb://localhost:27017`).

```bash
cd server
cp .env.example .env        # then set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET to different long random strings
npm install
npm run migrate:up          # create indexes + seed the admin (set ADMIN_EMAIL/ADMIN_PASSWORD in .env first)
npm run dev                 # API on http://localhost:4000
npm test                    # run the test suite (uses a throwaway DB on your local MongoDB)
npm run test:coverage       # with coverage report
```

Tests mirror the source layout: `server/tests/modules/<feature>/`, `tests/common/`, `tests/migrations/` and\n`tests/helpers/` (shared DB and auth helpers); the client does the same under `client/tests/`.\n\nServer layout: `src/modules/<feature>/` holds each feature's routes, controller, service,
repository, model and validation; `src/common/` holds shared config, errors and middleware.





## Running the client

```bash
cd client
npm install
npm run dev      # http://localhost:5173 (proxies /api to the server on :4000)
npm test         # component and unit tests (Vitest + React Testing Library)
npm run build    # production build
```


