# API Reference

Base URL: `http://localhost:4000/api`. Errors always use `{ "error": { "message": "...", "details": [...]? } }`.

## Authentication

Two JWTs are issued on register/login:

| Token   | Lifetime | Secret               | Use                                        |
|---------|----------|----------------------|--------------------------------------------|
| access  | 2 hours  | `JWT_ACCESS_SECRET`  | `Authorization: Bearer <token>` on protected routes |
| refresh | 7 days   | `JWT_REFRESH_SECRET` | Exchanged at `/auth/refresh` for a new pair |

Refresh tokens are **rotated**: each use revokes the presented token and issues a new one. Only a
SHA-256 hash is stored server-side. Re-using an already-rotated token revokes the whole token
family (assumed theft). A token of the wrong type is rejected on either route.

| Method | Path             | Body                          | Success                                  |
|--------|------------------|-------------------------------|------------------------------------------|
| POST   | `/auth/register` | `{ name, email, password }`   | 201 `{ user, accessToken, refreshToken }` |
| POST   | `/auth/login`    | `{ email, password }`         | 200 `{ user, accessToken, refreshToken }` |
| POST   | `/auth/refresh`  | `{ refreshToken }`            | 200 `{ accessToken, refreshToken }`       |
| POST   | `/auth/logout`   | `{ refreshToken }`            | 204 (idempotent)                          |
| GET    | `/auth/me`       | — (Bearer access token)       | 200 `{ user }`                            |

Notes: passwords are min 8 chars and stored as bcrypt hashes; emails are case-insensitive and
unique (409 on duplicate); `role` in the register body is ignored (admins are created by
migration/seed). Wrong password and unknown email return the same 401 message.
