# Test Report

Generated on 2026-12-13 from a clean run of both suites.

| Suite  | Runner                         | Test files | Tests | Passed | Failed |
|--------|--------------------------------|-----------:|------:|-------:|-------:|
| Server | Jest 30 + Supertest + ts-jest  | 13         | 156   | 156    | 0      |
| Client | Vitest 3 + React Testing Library | 24       | 194   | 194    | 0      |
| **Total** |                             | **37**     | **350** | **350** | **0** |

Environment: Node 20.12, MongoDB 7.0.12 (local), Windows 11.

## Coverage

| Suite  | Statements | Branches | Functions | Lines  |
|--------|-----------:|---------:|----------:|-------:|
| Server | 98.4%      | 82.53%   | 98.95%    | 99.18% |
| Client | 97.61%     | 93.75%   | 91.78%    | 97.61% |

Not measured: `server/src/server.ts` (process entry point, excluded in `jest.config.js`) and
`client/src/main.tsx` (the browser bootstrap). The remaining server branch gaps are default values in
the config and error-class constructors.

## Server (156 tests)

The server tests are integration tests: they call the real Express app with Supertest and talk to a real
MongoDB in a throwaway database (`event_management_test_<pid>`, dropped after the run). Nothing is
mocked except one deliberate failure injection.

| File                                              | Tests | What it proves |
|---------------------------------------------------|------:|----------------|
| `modules/auth/auth.test.ts`                       | 24 | Register/login validation, bcrypt hashing, role-escalation guard, 2h access / 7d refresh token lifetimes, token-type separation, refresh rotation with replay detection, logout, expired/garbage tokens |
| `modules/auth/auth-concurrency.test.ts`           | 1  | Two parallel sign-ups with the same email: exactly one wins |
| `modules/events/events.test.ts`                   | 39 | Admin-only CRUD, unique case-insensitive event code (409), field validation, upcoming-only listing, search filters (name, venue, category, price range, date range), add-seats rules |
| `modules/bookings/bookings.test.ts`               | 27 | Ticket validation, price snapshot and cent rounding, seat accounting, sold-out and started-event rules, no overselling under 12 parallel requests, owner-only cancel, seats returned exactly once, `canCancel` flag |
| `modules/bookings/event-bookings.test.ts`       | 6  | Admin list of an event's bookings with the user (no password hash), newest first, only that event, summary counts confirmed bookings only, empty event, admin-only, unknown id |
| `modules/bookings/booking-recovery.test.ts`       | 1  | Seats are given back if the booking record cannot be saved |
| `modules/auth/auth-cookies.test.ts`               | 21 | Tokens only in httpOnly, SameSite=Strict cookies (Secure in production) with 2h/7d lifetimes and scoped paths, none in response bodies, cookie auth, CSRF header required on cookie writes (not for Bearer), refresh rotation and cookie clearing, logout, CORS credentials |
| `modules/auth/admin-user.test.ts`                 | 10 | The admin is a normal DB user: logs in via the usual endpoint, same 401 as unknown email, `/me` and admin-only routes, role kept on refresh and re-read from the DB, deleted admin is locked out, cannot be self-registered, **books / lists / cancels its own bookings** |
| `scripts/seed-admin.test.ts`                      | 16 | `npm run db:seed-admin`: creates the admin (hashed, lower-cased email), safe to re-run and never overwrites a password, refuses to promote a normal user, `--reset` replaces password/email and signs the admin out everywhere, input checks |
| `migrations/migrations.test.ts`                   | 7  | Index migration (idempotent, reversible, enforced by the DB); the old admin-cleanup migration is now a no-op that never deletes admins |
| `common/error-handler.test.ts`                    | 1  | Unexpected errors become a generic 500 and leak nothing |
| `common/db.test.ts`                               | 1  | Test database connection helper works |
| `app/health.test.ts`                              | 2  | Health endpoint and JSON 404 |

## Client (194 tests)

| File                                              | Tests | What it proves |
|---------------------------------------------------|------:|----------------|
| `App.test.tsx`                                    | 25 | Whole-app routing: guards for visitors/users/admins, 404, return-to-page after login, navbar by role, sign out, slide-in mobile menu, admin sees Events + My bookings + Manage events and can book |
| `common/api/http.test.ts`                         | 11 | Cookie credentials + CSRF header (no bearer token), ApiError mapping, one shared session refresh for parallel 401s, retry once, session-lost callback, nothing written to browser storage |
| `common/components/ConfirmDialog.test.tsx`        | 6  | Confirm flow, inline errors, double-submit guard |
| `common/components/ActionMenu.test.tsx`           | 7  | Three-dot actions menu: opens/closes (button, Escape, outside click), runs and link items, focus handling, full keyboard use |
| `common/components/Select.test.tsx`               | 6  | Custom dropdown: options, mouse and keyboard selection, ARIA state, Escape and outside click |
| `common/components/DatePicker.test.tsx`           | 11 | Custom date / date-time picker (compact, height-limited so it never leaves the screen): month and year navigation, time stepping, keyboard use, Today and Clear, validation message |
| `common/config/env.test.ts`                       | 2  | API base URL: relative `/api` paths by default, `VITE_API_URL` prefix with trailing slashes ignored |
| `common/utils/date.test.ts`                       | 6  | Date value parsing, formatting and month-grid helpers |
| `common/utils/format.test.ts`                     | 2  | Price and date formatting |
| `modules/auth/AuthContext.test.tsx`               | 8  | Session restore from /me, login/register/logout, lost session, nothing stored in the browser |
| `modules/auth/ProtectedRoute.test.tsx`            | 5  | Anonymous, loading, user and admin-only behaviour |
| `modules/auth/auth-pages.test.tsx`                | 13 | Login and register forms: validation, server errors, loading state, show/hide password |
| `modules/auth/auth.api.test.ts`                   | 4  | Auth API calls: credential endpoints skip refresh, logout sends no token |
| `modules/events/event.availability.test.ts`       | 5  | Sold out / started / available rules (same as the server) |
| `modules/events/event.search.test.ts`             | 4  | Live search matching (name, city, code) and filter counting |
| `modules/events/EventCard.test.tsx`               | 5  | Book button disabled when sold out or started |
| `modules/events/EventsPage.test.tsx`              | 11 | Loading/empty/error states, live search by name or city, Filters side panel (category, price, dates) with removable chips, reset, price-range check, booking flow and refresh |
| `modules/events/event.api.test.ts`                | 8  | Query building, inclusive date range, admin calls |
| `modules/events/AdminEventsPage.test.tsx`         | 22 | Three-dot menu with every action, table, add/edit with validation, add seats, confirm-to-delete, server errors |
| `modules/events/EventDetailsPage.test.tsx`      | 8  | Event header and sales summary, bookings with user name/email, status tabs, search, empty/error states, back link |
| `modules/events/AddSeatsDialog.test.tsx`          | 1  | Server error handling |
| `modules/bookings/BookDialog.test.tsx`            | 12 | Ticket validation, count capped at the seats left (also for huge numbers), digits only, live total, errors, accessibility, double-submit guard |
| `modules/bookings/MyBookingsPage.test.tsx`        | 8  | Details, cancel visibility, confirm-then-cancel, errors, empty state |
| `modules/bookings/booking.api.test.ts`            | 4  | Booking API calls, including the admin event bookings list |

## How these tests were written (TDD)

For every feature the failing tests were committed first (`test(...)` commits, red), then the
implementation (`feat(...)` commits, green). See `git log --oneline`.

Two commits are *characterisation tests*: they were added after the code to cover behaviour that
already existed (failure paths on the server, API wrappers on the client). They passed immediately by
design, and their commit messages say so.

## Reproduce

```bash
cd server && npm run test:coverage     # needs MongoDB running locally
cd client && npm run test:coverage
```
