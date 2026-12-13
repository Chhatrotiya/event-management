# Eventful - Event Ticket Booking System

A full-stack event ticket booking app built as a TDD kata: browse upcoming events, search and filter
them, book tickets, and cancel before the event starts. Admins manage events and seats.

**Live demo:** frontend <https://event-management-two-opal.vercel.app/> | API health check <https://event-management-server-ochre.vercel.app/api/health>

- **Backend:** Node.js, Express 5, TypeScript, MongoDB (Mongoose), JWT access + refresh tokens
- **Frontend:** React 19, TypeScript, Tailwind CSS 4, React Router, Vite
- **Tests:** 350 automated tests (156 server, 194 client), written test-first - see [docs/test-report.md](docs/test-report.md)
- **Deployment:** two Vercel projects (serverless API + static SPA) - see [docs/deployment.md](docs/deployment.md)
- **Monorepo:** `server/`, `client/`, `docs/`, `prompts/`

| Folder     | Purpose                                                        |
|------------|----------------------------------------------------------------|
| `server/`  | REST API, migrations and the server test suite                 |
| `client/`  | Single-page app and the client test suite                      |
| `docs/`    | [API reference](docs/api.md), [test report](docs/test-report.md), [Vercel deployment](docs/deployment.md), screenshots |
| `prompts/` | AI chat history, exactly as the tool saved it (unmodified)     |

## Features

- **Auth:** register and log in; short-lived access token (2 hours) plus a rotating refresh token (7 days), both kept in httpOnly cookies (never in `localStorage`)
- **Events:** list upcoming events, search by name, venue, category, price range and date range
- **Booking:** choose a ticket count (the input stops at the seats left); seats decrease atomically; the Book button is disabled when sold out or started
- **My Bookings:** see every booking, cancel the ones that can still be cancelled
- **Admin:** add, edit and delete events and add seats from a compact three-dot actions menu on each row (role-protected on the server and in the UI)
- **Event details (admin):** a **Details** button on every event opens a page with sales figures (tickets sold, revenue, bookings, seats left) and every booking with the user who made it (name, email, tickets, total, status, date), filterable by status and searchable by name or email
- **Responsive UI** (lighter redesigned theme) with custom dropdowns, a compact date and time picker, a three-dot row actions menu, loading, empty and error states, accessible dialogs and inline validation

## Screenshots

Taken from the running app (the redesigned UI) against a seeded demo database.

| | |
|---|---|
| **Login** ![Login](docs/screenshots/01-login.png) | **Register** ![Register](docs/screenshots/02-register.png) |

**Events dashboard** - cards with seats left, a low-seat highlight, a disabled "Sold out" button and live search:

![Events dashboard](docs/screenshots/03-events-dashboard.png)

**Search and filter** - the Filters side panel (category, price range, date range) and the result with a removable filter chip:

| | |
|---|---|
| ![Filters panel](docs/screenshots/04a-filters-panel.png) | ![Search result](docs/screenshots/04-search-filter.png) |

**Booking dialog** with a live total. The ticket count stops at the seats left, so it can never be over-booked from the form:

| | |
|---|---|
| ![Book dialog](docs/screenshots/05-book-dialog.png) | ![Ticket limit](docs/screenshots/15-ticket-limit.png) |

**My Bookings** (confirmed, cancelled and started bookings; Cancel only where allowed) and the **cancel confirmation**:

![My bookings](docs/screenshots/06-my-bookings.png)
![Cancel confirmation](docs/screenshots/07-cancel-confirmation.png)

**Admin: manage events** - every action sits in a three-dot menu on the row:

| | |
|---|---|
| ![Admin events](docs/screenshots/08-admin-events.png) | ![Row actions menu](docs/screenshots/12-admin-row-menu.png) |

**Admin: event details** - sales summary and every booking with the user who made it, filterable by status and searchable by name or email:

![Event details](docs/screenshots/13-admin-event-details.png)

**Admin: add event** form and the compact date and time picker:

| | |
|---|---|
| ![Admin event form](docs/screenshots/09-admin-event-form.png) | ![Date picker](docs/screenshots/14-date-picker.png) |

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
- `ADMIN_EMAIL` (and optionally `ADMIN_NAME`, `ADMIN_PASSWORD`) - used **only once**, by `npm run db:seed-admin`, to create the admin; see [Admin account](#admin-account)
- `MONGODB_URI` if your MongoDB is not on the default address

```bash
npm install
npm run db:migrate       # one-time database setup: creates all indexes
npm run db:seed-admin    # one-time: creates the admin user (asks for a password if .env has none)
npm run dev              # API on http://localhost:4000  (GET /api/health)
```

`npm run db:migrate` creates the indexes; it is safe to run again at any time because migrations that were
already applied are skipped. `npm run db:seed-admin` creates the administrator and is safe to run again too.

`.env` is git-ignored; only `.env.example` is committed. Regular users register through the app;
the public register endpoint can only ever create regular users, never admins.

### Admin account

The admin is an **ordinary user in the database** with `role: admin`. It signs in through the same login as
everyone else, can book tickets and see its own bookings like any user, and can additionally manage events.
Nothing about the admin is read from `.env` at login.

- **Create it once:** put `ADMIN_EMAIL` (and optionally `ADMIN_NAME`) in `server/.env` and run `npm run db:seed-admin`.
  If `ADMIN_PASSWORD` / `ADMIN_PASSWORD_HASH` is not set it asks for the password with hidden input, so the
  password never has to be written in a file. Afterwards you can delete the `ADMIN_*` lines from `.env`.
- **Safe to re-run:** if an admin already exists it changes nothing and never overwrites the password.
- **Forgot the password or the admin email?** Run `npm run db:seed-admin -- --reset`. It sets the new email
  and password from `.env` (or the prompt) and signs the admin out everywhere by deleting its refresh tokens
  (an access token already issued can live for up to 2 hours). It needs access to the server and database,
  so only whoever runs the server can do it.
- **Change the password while you remember it:** the same `--reset` command works; there is no admin-only
  password screen in the app yet.
- Passwords are bcrypt hashes; a wrong password and an unknown email give the same 401. Self-registration
  can only ever create regular users, and the admin's email cannot be registered again.

### 2. Client

```bash
cd client
npm install
npm run dev              # http://localhost:5173, proxies /api to the server
```

The client reads `client/.env` (copy it from `client/.env.example`; it works unchanged). `API_PROXY_TARGET` is where the
dev server proxies `/api` (default `http://localhost:4000`; change it if the server runs on another port), and `VITE_API_URL`
is the API base URL for the browser, which you should leave empty so requests stay same-origin (see [Deployment](#deployment)).

Open http://localhost:5173, register an account, and sign in. To see **Manage events** and the event details
page, sign in as the admin you created with `npm run db:seed-admin` (see [Admin account](#admin-account)).

### Other commands

| Where    | Command                 | What it does                                  |
|----------|-------------------------|-----------------------------------------------|
| `server` | `npm test`              | Run the server tests (needs MongoDB running)  |
| `server` | `npm run test:coverage` | Tests with a coverage report                  |
| `server` | `npm run build` / `start` | Compile to `dist/` and run it               |
| `server` | `npm run db:migrate`    | Apply pending migrations (indexes)            |
| `server` | `npm run db:seed-admin` | Create the admin user (`-- --reset` after a forgotten password) |
| `server` | `npm run hash-password` | Print an `ADMIN_PASSWORD_HASH` line for the seed command |
| `server` | `npm run db:status`     | Show which migrations are applied             |
| `server` | `npm run db:rollback`   | Roll back the last migration                  |
| `server` | `npm run db:create <name>` | Create a new empty migration file          |
| `client` | `npm test`              | Run the client tests                          |
| `client` | `npm run test:coverage` | Tests with a coverage report                  |
| `client` | `npm run build`         | Type-check and build for production           |

Server tests use a real MongoDB in a throwaway database (`event_management_test_<pid>`) that is dropped
afterwards, so your development data is never touched.

### Troubleshooting

- **Admin login returns 401 "Invalid email or password".** The admin must exist in the database: run
  `npm run db:seed-admin`. If you forgot the password or email, run `npm run db:seed-admin -- --reset`.
- **`db:seed-admin` says an admin already exists.** That is expected on a second run. Use `-- --reset` to
  replace its credentials.
- **`db:seed-admin` says the email is already registered as a normal user.** Pick another `ADMIN_EMAIL`.
- **`JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set`.** Copy `.env.example` to `.env` and fill in both secrets.

## Deployment

Both apps deploy to Vercel as two projects (full guide: **[docs/deployment.md](docs/deployment.md)**):

- **Backend** (`server/`, preset *Other*): `server/api/index.ts` wraps the Express app as a serverless function and
  `server/vercel.json` routes `/api/*` to it. It needs a MongoDB Atlas database and the same variables as
  `.env.example` (`MONGODB_URI`, both JWT secrets, `NODE_ENV=production`, `CORS_ORIGIN`).
- **Frontend** (`client/`, preset *Vite*, no environment variables): `client/vercel.json` rewrites `/api/*` to the
  backend, so the `SameSite=Strict` auth cookies stay first-party, and rewrites every other route to `index.html`,
  so refreshing a deep link does not 404. `client/public/.htaccess` gives Apache hosts the same single-page-app fallback.
- After the first deploy run `npm run db:migrate` and `npm run db:seed-admin` locally against the Atlas database.

## Project structure

Both apps are organised by feature module, with shared code in `common/`.

```
server/
  api/index.ts, vercel.json    Vercel serverless entry and routing (deployment only)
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
    common/                    http client (cookie session + refresh), env config, shared components and utilities
    modules/
      auth/                    context, protected routes, login and register pages
      events/                  dashboard, filters, event card, admin page, event details page, forms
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
| GET    | `/api/events/:id/bookings`  | admin  | Bookings of an event with the user and a sales summary |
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
  bookings cannot be deleted (409) so no booking is orphaned; the admin is a normal user created with `npm run db:seed-admin`
  (never through the public API), and it can book tickets like anyone else.
- **Dependency pins for Node 20.12:** Mongoose 8, Vite 6, TypeScript 5, Vitest 3 and jsdom 26. Newer
  majors need Node 20.19+ (or, for TypeScript 7, a different test transformer).

## Testing

- **350 tests, all passing:** 156 server (Jest, Supertest, real MongoDB) and 194 client (Vitest, React
  Testing Library). Coverage: server 98.4% statements / 99.2% lines; client 97.6% statements / 97.6% lines.
- Full per-file results and how to reproduce them: **[docs/test-report.md](docs/test-report.md)**.
- **TDD history:** for each feature the failing tests are committed first (`test(...)`, red) and the
  implementation next (`feat(...)`, green). Run `git log --oneline` to see the pattern. Two commits are
  explicitly labelled as characterisation tests added afterwards to cover existing failure paths.

## Not done

- Deployment is configured for Vercel (see [docs/deployment.md](docs/deployment.md)); the serverless backend has cold starts and no rate limiting.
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
  the screenshots (re-taken after the UI redesign, in a throwaway database so my own data was untouched), and generated the coverage numbers and test report.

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
- Its first compact date picker still showed a scrollbar: it capped the popup below its real height, and
  only flipped it above the field when there was very little room below. I noticed it in the browser (the tests
  only checked that a limit existed); it was fixed and the test now checks the limit is high enough.
- I asked for a per-event chat between the admin and attendees, then decided I did not need it; it was
  removed completely (code, tests, docs) before anything was committed, and the commits contain only the details page.
- Its first choice of newest library versions did not run on my Node version; every one needed pinning.
- Its first Vercel setup for the backend failed: it told me to keep the *Express* preset (which expects an exported app
  entry) and did not account for Vercel requiring an output directory after the `build` script. I pasted the build
  log, and the fix was the *Other* preset plus a placeholder `server/public` output directory.
- It also first suggested deploying the two apps on separate domains, which would have broken the `SameSite=Strict`
  cookies; the `/api` rewrite in `client/vercel.json` keeps everything on one origin. When I set `CORS_ORIGIN` to
  localhost and the deployed site still worked, it explained why: the browser never makes a cross-origin call.

### Reflection

AI made the heavy, repetitive parts - scaffolding, test cases, form components, configs - dramatically
faster, and writing tests first kept the generated code honest: when something broke, a test said so.
The biggest cost was that it is confidently wrong in small ways (the examples above), and when the same
tool writes both the tests and the code, a shared misunderstanding can pass silently. What worked as a
safeguard was reviewing each red/green step before committing, running the app for real, and asking it
to attack its own work (concurrency tests, coverage gaps). I came out understanding the design well
enough to explain it: refresh-token rotation and reuse detection, atomic seat reservation without
transactions, and why `common/` never imports from `modules/`.
