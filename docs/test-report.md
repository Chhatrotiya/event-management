# Test Report

Generated on 2026-12-11 from a clean run of both suites.

| Suite  | Runner                         | Test files | Tests | Passed | Failed |
|--------|--------------------------------|-----------:|------:|-------:|-------:|
| Server | Jest 30 + Supertest + ts-jest  | 11         | 155   | 155    | 0      |
| Client | Vitest 3 + React Testing Library | 17       | 136   | 136    | 0      |
| **Total** |                             | **28**     | **291** | **291** | **0** |

Environment: Node 20.12, MongoDB 7.0.12 (local), Windows 11.

## Coverage

| Suite  | Statements | Branches | Functions | Lines  |
|--------|-----------:|---------:|----------:|-------:|
| Server | 97.88%     | 80.14%   | 100%      | 99.37% |
| Client | 98.56%     | 96.59%   | 95.61%    | 98.56% |

Not measured: `server/src/server.ts` (process entry point, excluded in `jest.config.js`) and
`client/src/main.tsx` (the browser bootstrap). The remaining server branch gaps are default values in
the config and error-class constructors.

## Server (155 tests)

The server tests are integration tests: they call the real Express app with Supertest and talk to a real
MongoDB in a throwaway database (`event_management_test_<pid>`, dropped after the run). Nothing is
mocked except one deliberate failure injection.

| File                                              | Tests | What it proves |
|---------------------------------------------------|------:|----------------|
| `modules/auth/auth.test.ts`                       | 24 | Register/login validation, bcrypt hashing, role-escalation guard, 2h access / 7d refresh token lifetimes, token-type separation, refresh rotation with replay detection, logout, expired/garbage tokens |
| `modules/auth/auth-concurrency.test.ts`           | 1  | Two parallel sign-ups with the same email: exactly one wins |
| `modules/events/events.test.ts`                   | 39 | Admin-only CRUD, unique case-insensitive event code (409), field validation, upcoming-only listing, search filters (name, venue, category, price range, date range), add-seats rules |
| `modules/bookings/bookings.test.ts`               | 27 | Ticket validation, price snapshot and cent rounding, seat accounting, sold-out and started-event rules, no overselling under 12 parallel requests, owner-only cancel, seats returned exactly once, `canCancel` flag |
| `modules/bookings/booking-recovery.test.ts`       | 1  | Seats are given back if the booking record cannot be saved |
| `modules/auth/auth-cookies.test.ts`               | 21 | Tokens only in httpOnly, SameSite=Strict cookies (Secure in production) with 2h/7d lifetimes and scoped paths, none in response bodies, cookie auth, CSRF header required on cookie writes (not for Bearer), refresh rotation and cookie clearing, logout, CORS credentials |
| `modules/auth/admin-auth.test.ts`                 | 30 | `.env`-only admin: login without a DB record, case/whitespace, hash mode, same 401 as unknown email, changed or removed credentials kill old logins and tokens, refresh rotation/replay, reserved email, legacy DB admin rows refused, admin cannot book, credential-version and start-up validation |
| `migrations/migrations.test.ts`                   | 8  | Index migration (idempotent, reversible, enforced by the DB) and legacy admin cleanup (removes admin users and their tokens, keeps normal users, safe to re-run) |
| `common/error-handler.test.ts`                    | 1  | Unexpected errors become a generic 500 and leak nothing |
| `common/db.test.ts`                               | 1  | Test database connection helper works |
| `app/health.test.ts`                              | 2  | Health endpoint and JSON 404 |

## Client (136 tests)

| File                                              | Tests | What it proves |
|---------------------------------------------------|------:|----------------|
| `App.test.tsx`                                    | 20 | Whole-app routing: guards for visitors/users/admins, 404, return-to-page after login, navbar by role, sign out, mobile menu, env admin has no bookings UI (no My bookings link, no Book button, /bookings redirects) |
| `common/api/http.test.ts`                         | 11 | Cookie credentials + CSRF header (no bearer token), ApiError mapping, one shared session refresh for parallel 401s, retry once, session-lost callback, nothing written to browser storage |
| `common/components/ConfirmDialog.test.tsx`        | 6  | Confirm flow, inline errors, double-submit guard |
| `common/utils/format.test.ts`                     | 2  | Price and date formatting |
| `modules/auth/AuthContext.test.tsx`               | 8  | Session restore from /me, login/register/logout, lost session, nothing stored in the browser |
| `modules/auth/ProtectedRoute.test.tsx`            | 5  | Anonymous, loading, user and admin-only behaviour |
| `modules/auth/auth-pages.test.tsx`                | 11 | Login and register forms: validation, server errors, loading state |
| `modules/auth/auth.api.test.ts`                   | 4  | Auth API calls: credential endpoints skip refresh, logout sends no token |
| `modules/events/event.availability.test.ts`       | 5  | Sold out / started / available rules (same as the server) |
| `modules/events/EventCard.test.tsx`               | 5  | Book button disabled when sold out or started |
| `modules/events/EventsPage.test.tsx`              | 9  | Loading/empty/error states, search and clear, price-range check, booking flow and refresh |
| `modules/events/event.api.test.ts`                | 8  | Query building, inclusive date range, admin calls |
| `modules/events/AdminEventsPage.test.tsx`         | 20 | Table, add/edit with validation, add seats, confirm-to-delete, server errors |
| `modules/events/AddSeatsDialog.test.tsx`          | 1  | Server error handling |
| `modules/bookings/BookDialog.test.tsx`            | 10 | Ticket validation, live total, errors, accessibility, double-submit guard |
| `modules/bookings/MyBookingsPage.test.tsx`        | 8  | Details, cancel visibility, confirm-then-cancel, errors, empty state |
| `modules/bookings/booking.api.test.ts`            | 3  | Booking API calls |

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
