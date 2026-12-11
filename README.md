# Eventful - Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata: browse upcoming events, search and filter
them, book tickets, and cancel before the event starts. Admins manage events and seats.

- **Backend:** Node.js, Express 5, TypeScript, MongoDB (Mongoose), JWT access + refresh tokens
- **Frontend:** React 19, TypeScript, Tailwind CSS 4, React Router, Vite
- **Tests:** 291 automated tests (155 server, 136 client), written test-first - see [docs/test-report.md](docs/test-report.md)
- **Monorepo:** `server/`, `client/`, `docs/`, `prompts/`

| Folder     | Purpose                                                        |
|------------|----------------------------------------------------------------|
| `server/`  | REST API, migrations and the server test suite                 |
| `client/`  | Single-page app and the client test suite                      |
| `docs/`    | [API reference](docs/api.md), [test report](docs/test-report.md), screenshots |
| `prompts/` | AI chat history, exactly as the tool saved it (unmodified)     |

## Features

- **Auth:** register and log in; short-lived access token (2 hours) plus a rotating refresh token (7 days), both kept in httpOnly cookies (never in `localStorage`)
- **Events:** list upcoming events, search by name, venue, category, price range and date range
- **Booking:** choose a ticket count; seats decrease atomically; the Book button is disabled when sold out or started
- **My Bookings:** see every booking, cancel the ones that can still be cancelled
- **Admin:** add, edit and delete events and add seats (role-protected on the server and in the UI)
- **Responsive UI** with loading, empty and error states, accessible dialogs and inline validation

## Screenshots

Taken from the running app against a seeded demo database.

| | |
|---|---|
| **Login** ![Login](docs/screenshots/01-login.png) | **Register** ![Register](docs/screenshots/02-register.png) |

**Events dashboard** - cards with seats left, low-seat highlight, a disabled "Sold out" button, and search filters:

![Events dashboard](docs/screenshots/03-events-dashboard.png)

**Search and filter** (category = concert):

![Search](docs/screenshots/04-search-filter.png)

**Booking dialog** with ticket choice and live total:

![Book dialog](docs/screenshots/05-book-dialog.png)

**My Bookings** (confirmed and cancelled bookings; Cancel only where allowed) and the **cancel confirmation**:

![My bookings](docs/screenshots/06-my-bookings.png)
![Cancel confirmation](docs/screenshots/07-cancel-confirmation.png)

**Admin** - manage events, and the add-event form:

![Admin events](docs/screenshots/08-admin-events.png)
![Admin event form](docs/screenshots/09-admin-event-form.png)

**Mobile** layout and menu:

| | |
|---|---|
| ![Mobile events](docs/screenshots/10-mobile-events.png) | ![Mobile menu](docs/screenshots/11-mobile-menu.png) |

## Getting started

### Prerequisites

- Node.js 20 or newer (developed on 20.12)
- A running MongoDB (default `mongodb://localhost:27017`)

### 1. Server

```bash
cd server
cp .env.example .env     # Windows PowerShell: Copy-Item .env.example .env
```

Edit `server/.env`:

- `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` - two **different** long random strings, e.g.
  `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (min 8 characters) - the admin account. It lives only in `.env`; see [Admin account](#admin-account)
- `MONGODB_URI` if your MongoDB is not on the default address

```bash
npm install
npm run db:migrate       # one-time database setup: creates all indexes
npm run dev              # API on http://localhost:4000  (GET /api/health)
```

`npm run db:migrate` is the only database setup step. It is safe to run again at any time: migrations
that were already applied are skipped. It also deletes any admin user left in the database by older
versions, so only the credentials in `.env` can sign in as admin.

`.env` is git-ignored; only `.env.example` is committed. Regular users register through the app;
the public register endpoint can only ever create regular users, never admins.

### Admin account

The admin is defined **only in `server/.env`** - there is no admin record in the database and no seeding.
Every admin login is checked against `.env`:

- To change the admin email or password, edit `.env` and **restart the server**. The old credentials stop
  working immediately, and every admin session issued before the change is rejected (admin tokens carry a
  fingerprint of the credentials, an HMAC keyed with the JWT secret, so the password can never be read from
  a token). Remove the admin variables to disable admin access entirely.
- Use `ADMIN_PASSWORD_HASH` instead of `ADMIN_PASSWORD` to keep the plain password out of the file:
  `npm run hash-password` prompts (hidden input) and prints the line to paste. Set only one of the two.
- The server refuses to start with a half-configured, malformed or weak (< 8 characters) admin.
- The admin email is reserved: nobody can register it, and a database user can never be an admin.
- Comparisons are constant-time and a wrong admin password gives the same 401 as an unknown email.
- The admin is a management account (events and seats). It has no user record, so booking endpoints are
  for regular users only and return 403 for the admin.

### 2. Client

```bash
cd client
npm install
npm run dev              # http://localhost:5173, proxies /api to the server
```

If the server runs on a different port, start the client with `API_PROXY_TARGET=http://localhost:4100 npm run dev`.

Open http://localhost:5173, register an account, and sign in. Sign in with the admin credentials from
your `.env` to see **Manage events**.

### Other commands

| Where    | Command                 | What it does                                  |
|----------|-------------------------|-----------------------------------------------|
| `server` | `npm test`              | Run the server tests (needs MongoDB running)  |
| `server` | `npm run test:coverage` | Tests with a coverage report                  |
| `server` | `npm run build` / `start` | Compile to `dist/` and run it               |
| `server` | `npm run db:migrate`    | Apply pending migrations (indexes, admin cleanup) |
| `server` | `npm run hash-password` | Print an `ADMIN_PASSWORD_HASH` line for `.env` |
| `server` | `npm run db:status`     | Show which migrations are applied             |
| `server` | `npm run db:rollback`   | Roll back the last migration                  |
| `server` | `npm run db:create <name>` | Create a new empty migration file          |
| `client` | `npm test`              | Run the client tests                          |
| `client` | `npm run test:coverage` | Tests with a coverage report                  |
| `client` | `npm run build`         | Type-check and build for production           |

Server tests use a real MongoDB in a throwaway database (`event_management_test_<pid>`) that is dropped
afterwards, so your development data is never touched.

### Troubleshooting

- **Admin login returns 401 "Invalid email or password".** The admin is read from `server/.env` when the
  server starts: check `ADMIN_EMAIL` and `ADMIN_PASSWORD` (or `ADMIN_PASSWORD_HASH`) there and **restart
  the server** after any change. Wrong passwords and unknown emails deliberately give the same 401.
- **Changed the admin password in `.env` and the old one still works.** Restart the server (it reads `.env`
  at start-up). If it still works, run `npm run db:migrate` once to delete the admin row that older
  versions stored in the database.
- **Server stops with an `ADMIN_...` error.** The admin settings are incomplete or invalid; the message says which.
- **`JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set`.** Copy `.env.example` to `.env` and fill in both secrets.

## Project structure

Both apps are organised by feature module, with shared code in `common/`.

```
server/
  migrations/                  index creation + legacy admin cleanup (migrate-mongo)
  src/
    app.ts, server.ts          Express app factory / process entry point
    common/                    config, errors, middleware, utils
    modules/
      auth/                    routes, controller, service, token service, validation, middleware, refresh-token model
      users/                   user model + repository
      events/                  model, repository, service, controller, routes, validation
      bookings/                model, repository, service, controller, routes, validation
  tests/                       mirrors src: modules/<feature>/, common/, migrations/, helpers/

client/
  src/
    App.tsx, main.tsx          route table / bootstrap
    app/                       navbar, layout, 404 page
    common/                    http client (cookie session + refresh), shared components and utilities
    modules/
      auth/                    context, protected routes, login and register pages
      events/                  dashboard, filters, event card, admin page, forms
      bookings/                book dialog, My Bookings page
  tests/                       mirrors src
```

Within a server module the layers are: **routes** (wiring) -> **controller** (HTTP only) -> **service**
(business rules) -> **repository** (database access). Services never touch Express; controllers never
touch Mongoose queries.

## API

Full reference with request/response shapes: [docs/api.md](docs/api.md).

| Method | Path                         | Access | Purpose |
|--------|------------------------------|--------|---------|
| POST   | `/api/auth/register`         | public | Create a user and sign in |
| POST   | `/api/auth/login`            | public | Sign in |
| POST   | `/api/auth/refresh`          | cookie | Rotate the refresh cookie; sets new cookies (204) |
| POST   | `/api/auth/logout`           | cookie | Revoke the refresh token and clear both cookies |
| GET    | `/api/auth/me`               | user   | Current user |
| GET    | `/api/events`                | user   | Upcoming events |
| GET    | `/api/events/search`         | user   | Search by name, venue, category, price range, date range |
| POST   | `/api/events`                | admin  | Add an event |
| PUT    | `/api/events/:id`            | admin  | Update an event |
| DELETE | `/api/events/:id`            | admin  | Delete an event |
| POST   | `/api/events/:id/add-seats`  | admin  | Add seats |
| POST   | `/api/events/:id/book`       | user   | Book tickets |
| GET    | `/api/bookings/me`           | user   | My bookings |
| POST   | `/api/bookings/:id/cancel`   | owner  | Cancel a booking |

`refresh` and `logout` are additions to the required list; they are what make refresh tokens work.

## Business rules and how they are enforced

| Rule | Enforced by |
|------|-------------|
| Event code is unique (case-insensitive) | Unique DB index (the source of truth, so races are covered too) and a clear 409 `Event code X already exists` |
| Ticket count is a whole number >= 1 and <= seats available | Request validation (400) and a conditional atomic update (409 `Only N seats are available`); seats never change on a rejected request |
| No past events can be booked | The same atomic update requires `date > now`; the UI disables the button |
| No overselling | `findOneAndUpdate` with `seatsAvailable >= tickets` - tested with 12 parallel requests for 5 seats |
| Booking record | Stores user, event, tickets, **price per ticket at booking time**, total (rounded to cents), booking time and status |
| Only the owner can cancel, only before the event starts, only once | Owner check (403), start check (409), atomic `confirmed -> cancelled` flip so racing cancels return seats exactly once |

## Design decisions worth knowing

- **Refresh-token rotation with reuse detection.** Each refresh token has a `jti` (its own id) and a
  `familyId` (its login session). Using a token revokes it and issues a new one in the same family;
  presenting an already-used token revokes the whole family. Only a SHA-256 hash is stored, and a TTL
  index deletes expired tokens.
- **No database transactions.** A standalone MongoDB has none, so booking reserves seats atomically
  first and releases them if saving the booking fails (tested).
- **Tokens live in httpOnly cookies, not `localStorage`.** The server sets `access_token` (2h, path `/api`)
  and `refresh_token` (7d, path `/api/auth`) as `HttpOnly; SameSite=Strict` (plus `Secure` in production), so
  page scripts - including injected ones (XSS) - can never read them. The login/register/refresh responses
  contain no tokens, and the client stores nothing: on load it asks `GET /api/auth/me` who is signed in.
- **CSRF protection.** Cookies are sent automatically, so writes authenticated by cookie must carry an
  `X-Requested-With: XMLHttpRequest` header (403 otherwise). Cross-site forms cannot add it and cross-origin
  `fetch` with it is stopped by CORS preflight; `SameSite=Strict` is a second layer. CORS allows credentials
  only for `CORS_ORIGIN`. A `Authorization: Bearer` header is still accepted for non-browser clients.
- **The client shares one session refresh** between parallel failing requests, because the server would
  treat two uses of the same refresh token as theft.
- **Choices the brief left open:** search and listing only return upcoming events; `PUT` cannot change
  seats (use add-seats, an atomic increment); admins cannot create events in the past; an event with
  bookings cannot be deleted (409) so no booking is orphaned; the admin comes from `.env` only,
  never from the database or the public API.
- **Dependency pins for Node 20.12:** Mongoose 8, Vite 6, TypeScript 5, Vitest 3 and jsdom 26. Newer
  majors need Node 20.19+ (or, for TypeScript 7, a different test transformer).

## Testing

- **291 tests, all passing:** 155 server (Jest, Supertest, real MongoDB) and 136 client (Vitest, React
  Testing Library). Coverage: server 97.9% statements / 99.4% lines; client 98.6% statements.
- Full per-file results and how to reproduce them: **[docs/test-report.md](docs/test-report.md)**.
- **TDD history:** for each feature the failing tests are committed first (`test(...)`, red) and the
  implementation next (`feat(...)`, green). Run `git log --oneline` to see the pattern. Two commits are
  explicitly labelled as characterisation tests added afterwards to cover existing failure paths.

## Not done

- No live deployment (the optional bonus).
- No pagination on event lists; the data set the brief implies is small.
- No password reset or email verification (outside the brief).

## My AI Usage

### Tools

I used one AI tool for this project: **Claude Code** (Anthropic's coding agent, running Claude Sonnet 5.5
inside the VS Code extension). Every commit that involved it carries a `Co-Authored-By: Claude Sonnet 5.5`
trailer. The complete, unedited session history is in [`prompts/`](prompts/), exactly as Claude Code saved
it (a `.jsonl` file, copied in before each commit and never edited or converted).

### How I used it

- **Planning:** I gave it the assessment PDF and my stack choices (Express + TypeScript, React + TypeScript,
  MongoDB, a modular monorepo) and had it break the work into a plan: backend modules first, then the client.
- **Test-first development:** for every feature the AI drafted the failing tests from the business rules in
  the brief, I approved committing them (red), and then it wrote the implementation until they passed
  (green). The business rules that matter most - no overselling, exactly-once seat return, owner-only
  cancellation, unique codes - are covered by concurrency and edge-case tests, not just happy paths.
- **Boilerplate and configuration:** project scaffolding, TypeScript/Jest/Vite configs, `.gitignore`,
  migrations, form components and styling.
- **Debugging and environment problems:** version incompatibilities with my Node 20.12 (Mongoose 9, Vite 8,
  jsdom 31, TypeScript 7 all had to be pinned back), an in-memory MongoDB that timed out while starting
  (most likely downloading its binary; switched to a throwaway database on my local MongoDB), and an encoding problem.
- **Verification and docs:** it ran the whole app against a seeded demo database, drove a browser to capture
  the screenshots, and generated the coverage numbers and test report.

### Decisions that were mine

I chose the stack and the modular folder structure for both apps, asked for refresh tokens with 2-hour access
and 7-day refresh lifetimes, asked for tests to live in a top-level `tests/` folder that mirrors `src/`,
spotted the `tsconfig.json` problems in my editor (the deprecated `node10` module resolution, and the
editor's TypeScript 7 choking on a file inside `node_modules`) and had them fixed, kept the auth
middleware inside the auth module, had
`.vscode/` ignored, and **approved every commit message before it was made**.

### What the AI got wrong, and how it was caught

Being transparent about this matters more than a clean story:

- A PowerShell edit turned a template string into a plain string, so the duplicate-code error would have
  read `Event code ${code} already exists`. My test only used a loose regex and still passed; I tightened
  it to assert the exact message.
- Windows PowerShell saved some files in the legacy code page, corrupting `₹`, `...` and arrows (they
  became `?` or invalid UTF-8). It showed up as crashing regexes in client tests; I scanned the repo for
  invalid UTF-8 and repaired every file.
- A "session lost" test used an invented window event instead of how the code really works; it was
  rewritten to call the handler the HTTP client actually receives.
- Its first choice of newest library versions did not run on my Node version; every one needed pinning.

### Reflection

AI made the heavy, repetitive parts - scaffolding, test cases, form components, configs - dramatically
faster, and writing tests first kept the generated code honest: when something broke, a test said so.
The biggest cost was that it is confidently wrong in small ways (the examples above), and when the same
tool writes both the tests and the code, a shared misunderstanding can pass silently. What worked as a
safeguard was reviewing each red/green step before committing, running the app for real, and asking it
to attack its own work (concurrency tests, coverage gaps). I came out understanding the design well
enough to explain it: refresh-token rotation and reuse detection, atomic seat reservation without
transactions, and why `common/` never imports from `modules/`.
