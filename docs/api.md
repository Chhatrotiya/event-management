# API Reference

Base URL: `http://localhost:4000/api`. Errors always use `{ "error": { "message": "...", "details": [...]? } }`.

## Authentication

Two JWTs are issued on register/login:

| Token   | Lifetime | Secret               | Use                                        |
|---------|----------|----------------------|--------------------------------------------|
| access  | 2 hours  | `JWT_ACCESS_SECRET`  | `access_token` cookie (or `Authorization: Bearer`) on protected routes |
| refresh | 7 days   | `JWT_REFRESH_SECRET` | `refresh_token` cookie, exchanged at `/auth/refresh` for a new pair |

Tokens are **never in response bodies**: the server sets them as `HttpOnly; SameSite=Strict` cookies (`Secure`
in production). `access_token` has path `/api`; `refresh_token` has path `/api/auth`. Writes authenticated by
cookie (every non-GET request, including refresh and logout) must send `X-Requested-With: XMLHttpRequest`,
otherwise 403 (CSRF defence). Requests using a `Authorization: Bearer` header do not need it.

Refresh tokens are **rotated**: each use revokes the presented token and issues a new one. Only a
SHA-256 hash is stored server-side. Re-using an already-rotated token revokes the whole token
family (assumed theft). A token of the wrong type is rejected on either route.

| Method | Path             | Body                          | Success                                  |
|--------|------------------|-------------------------------|------------------------------------------|
| POST   | `/auth/register` | `{ name, email, password }`   | 201 `{ user }` + sets both cookies        |
| POST   | `/auth/login`    | `{ email, password }`         | 200 `{ user }` + sets both cookies        |
| POST   | `/auth/refresh`  | — (refresh cookie)            | 204 + rotated cookies; 401 clears them    |
| POST   | `/auth/logout`   | — (refresh cookie)            | 204, clears both cookies (idempotent)     |
| GET    | `/auth/me`       | — (access cookie)             | 200 `{ user }`                            |

Notes: passwords are min 8 chars and stored as bcrypt hashes; emails are case-insensitive and
unique (409 on duplicate); `role` in the register body is ignored. The admin is a normal user with
`role: admin`, created with `npm run db:seed-admin`; it logs in through `/auth/login` like everyone else, can use
the booking endpoints, and additionally the admin-only event endpoints. Its email cannot be registered (409).
Wrong password and unknown email return the same 401 message.

## Events (all require an access token: cookie or Bearer)

Event fields: `id, code, name, venue, category (concert|conference|sports|theatre|other), date (ISO 8601), price, seatsAvailable`.

| Method | Path                      | Role  | Body / query                                   | Success |
|--------|---------------------------|-------|------------------------------------------------|---------|
| GET    | `/events`                 | any   | —                                              | 200 `{ events }` upcoming only, soonest first, sold-out included |
| GET    | `/events/search`          | any   | `name, venue` (partial, case-insensitive), `category`, `minPrice, maxPrice`, `from, to` | 200 `{ events }` (upcoming only) |
| POST   | `/events`                 | admin | `{ code, name, venue, category, date, price, seatsAvailable }` | 201 `{ event }` |
| PUT    | `/events/:id`             | admin | any of `code, name, venue, category, date, price` | 200 `{ event }` |
| DELETE | `/events/:id`             | admin | —                                              | 204 |
| POST   | `/events/:id/add-seats`   | admin | `{ seats }` (whole number >= 1)                | 200 `{ event }` |

Rules: event `code` is unique, case-insensitive (409 `Event code X already exists`); `date` must be in
the future when creating/updating; seats cannot be edited through PUT (use add-seats, an atomic
increment); unknown or malformed ids return 404; non-admins get 403, missing token 401.

## Bookings (all require an access token: cookie or Bearer)

| Method | Path                      | Body          | Success |
|--------|---------------------------|---------------|---------|
| POST   | `/events/:id/book`        | `{ tickets }` (whole number >= 1) | 201 `{ booking }` |
| GET    | `/bookings/me`            | —             | 200 `{ bookings }` newest first |
| POST   | `/bookings/:id/cancel`    | —             | 200 `{ booking }` |

Booking fields: `id, eventId, tickets, pricePerTicket, totalPrice, status (confirmed|cancelled),
bookedAt, cancelledAt, canCancel, event { id, code, name, venue, category, date }`.

Rules and errors:
- `tickets` must be a whole number >= 1 → 400 otherwise. More than the seats left → 409
  `Only N seats are available`; none left → 409 `Event is sold out`; event already started → 409.
  Seats and bookings are unchanged on any failure.
- `totalPrice` = ticket price at booking time x tickets, rounded to cents; later price changes do not affect it.
- Seats are reserved with one conditional atomic update, so concurrent requests cannot oversell.
- Cancel: only the booking's owner (403 otherwise; admins can only cancel their own bookings too), only before the event starts
  (409), not twice (409). Cancelling returns the tickets to the event exactly once, even if
  several cancel requests race.
- `canCancel` is true only for confirmed bookings whose event has not started.
- Admin only: `GET /events/:id/bookings` → 200 `{ event, summary, bookings }`. Each booking has `id, tickets,
  pricePerTicket, totalPrice, status, bookedAt, cancelledAt, user { id, name, email }`, newest first. `summary` is
  `{ totalBookings, confirmedBookings, cancelledBookings, ticketsSold, revenue }`; `ticketsSold` and `revenue`
  count confirmed bookings only. Unknown event → 404, non-admin → 403.
- An event that has bookings cannot be deleted (409 `Event has bookings and cannot be deleted`).

