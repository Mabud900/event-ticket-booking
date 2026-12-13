# Test Report — TicketVault Backend

Generated: 2026-12-13T09:48:01.141Z

## Summary

- **Test files**: 21/21 passed
- **Tests**: 61 tests passed, 0 tests failed, 0 tests skipped
- **Result**: ✅ ALL PASSING

## Coverage (v8 provider)

| Metric | Coverage |
| --- | --- |
| Statements | 92.85% |
| Branches | 90.11% |
| Functions | 95.08% |
| Lines | 94.92% |

## Suites

| Suite | File | Tests |
| --- | --- | --- |
| ✅ | `test/auth.test.js` | 9 |
| ✅ | `test/bookings.test.js` | 19 |
| ✅ | `test/concurrency.test.js` | 2 |
| ✅ | `test/events.test.js` | 24 |
| ✅ | `test/health.test.js` | 1 |
| ✅ | `test/middleware.test.js` | 6 |

## Per-test detail

### test/auth.test.js

- ✅ POST /api/auth/register creates a user and returns 201 with a token and safe user payload
- ✅ POST /api/auth/register rejects a duplicate email with 409
- ✅ POST /api/auth/register rejects an invalid email with 400
- ✅ POST /api/auth/register rejects a short password with 400
- ✅ POST /api/auth/register rejects a missing name with 400
- ✅ POST /api/auth/login logs in a registered user and returns a token and user payload
- ✅ POST /api/auth/login rejects a wrong password with 401
- ✅ POST /api/auth/login rejects an unknown email with 401 (no user enumeration)
- ✅ POST /api/auth/login rejects a missing body with 400

### test/bookings.test.js

- ✅ POST /api/events/:id/book books tickets, decrements seats, and stores total price at booking time
- ✅ POST /api/events/:id/book rejects 0 tickets with 400 and does not change seats
- ✅ POST /api/events/:id/book rejects a non-integer ticket count with 400
- ✅ POST /api/events/:id/book rejects booking more tickets than seats available with 400
- ✅ POST /api/events/:id/book rejects a sold-out event with 400 and a clear error
- ✅ POST /api/events/:id/book rejects booking a past event with 400
- ✅ POST /api/events/:id/book 404s when the event does not exist
- ✅ POST /api/events/:id/book requires auth
- ✅ POST /api/events/:id/add-seats (admin only) adds seats and returns the updated event
- ✅ POST /api/events/:id/add-seats (admin only) rejects a non-admin with 403
- ✅ POST /api/events/:id/add-seats (admin only) rejects a non-positive seat count with 400
- ✅ GET /api/bookings/me lists only the logged-in user bookings (never other users)
- ✅ GET /api/bookings/me includes event details on each booking
- ✅ GET /api/bookings/me requires auth
- ✅ POST /api/bookings/:id/cancel cancels a booking and returns tickets to the event
- ✅ POST /api/bookings/:id/cancel rejects cancellation by a different user with 403
- ✅ POST /api/bookings/:id/cancel rejects cancelling twice with 409
- ✅ POST /api/bookings/:id/cancel rejects cancelling once the event has started with 400
- ✅ POST /api/bookings/:id/cancel 404s on an unknown booking

### test/concurrency.test.js

- ✅ concurrent booking of the last seat awards the seat to exactly one user and rejects the other
- ✅ concurrent booking of the last seat never sells more seats than available under parallel load

### test/events.test.js

- ✅ POST /api/events (admin only) creates an event with 201 and echoes all fields
- ✅ POST /api/events (admin only) rejects a non-admin user with 403
- ✅ POST /api/events (admin only) rejects an unauthenticated call with 401
- ✅ POST /api/events (admin only) rejects a duplicate event code with 409 and a clear message
- ✅ POST /api/events (admin only) rejects a missing code with 400
- ✅ POST /api/events (admin only) rejects a past dateTime with 400
- ✅ POST /api/events (admin only) rejects a negative price with 400
- ✅ POST /api/events (admin only) rejects a non-integer seatsAvailable with 400
- ✅ POST /api/events (admin only) rejects an unknown category with 400
- ✅ GET /api/events (protected) requires auth
- ✅ GET /api/events (protected) lists upcoming events only, date-ascending
- ✅ GET /api/events/search filters by name substring (case-insensitive)
- ✅ GET /api/events/search filters by venue and category
- ✅ GET /api/events/search filters by date range
- ✅ GET /api/events/search filters by price range
- ✅ GET /api/events/search requires auth
- ✅ PUT /api/events/:id (admin only) updates editable fields and bumps updated_at
- ✅ PUT /api/events/:id (admin only) rejects updating to an existing code with 409
- ✅ PUT /api/events/:id (admin only) allows keeping your own code on update
- ✅ PUT /api/events/:id (admin only) rejects a non-admin with 403
- ✅ PUT /api/events/:id (admin only) 404s on an unknown id
- ✅ DELETE /api/events/:id (admin only) deletes an event and returns 204, then 404 on re-read
- ✅ DELETE /api/events/:id (admin only) rejects a non-admin with 403
- ✅ DELETE /api/events/:id (admin only) 404s on an unknown id

### test/health.test.js

- ✅ GET /api/health reports that the API is alive

### test/middleware.test.js

- ✅ requireAuth middleware rejects a request without an Authorization header (401 TOKEN_MISSING)
- ✅ requireAuth middleware rejects a garbage token (401 TOKEN_INVALID)
- ✅ requireAuth middleware rejects a token signed with the wrong secret (401 TOKEN_INVALID)
- ✅ requireAuth middleware rejects an expired token (401 TOKEN_INVALID)
- ✅ requireAdmin middleware rejects a valid but non-admin token (403 ADMIN_REQUIRED)
- ✅ requireAdmin middleware admits an admin token and attaches req.user
