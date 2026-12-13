# 🎟️ TicketVault — Event Ticket Booking System

A full-stack event ticket booking system built for the **Incubyte TDD Kata**:
a RESTful Node.js/Express API backed by SQLite, JWT authentication, and a
React + Tailwind single-page application — developed strictly test-first.

| | |
| --- | --- |
| **Backend** | Node.js 22+, Express 4, `node:sqlite` (real file-backed SQLite, no native deps), zod validation, jsonwebtoken, bcryptjs |
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, react-router 6 |
| **Testing** | Vitest + supertest — **61 tests, 92.85% statement coverage** ([test report](docs/test-report.md)) |
| **Database** | SQLite via Node's built-in `node:sqlite` module — real persistence, zero native compilation |
| **Process** | TDD (Red-Green-Refactor visible in commit history), conventional commits, AI co-authored commits |

---

## Features

- **Authentication** — register/login with bcrypt-hashed passwords and JWT tokens; protected routes; admin role.
- **Events** — admin CRUD with unique event codes, categories (concert / conference / sports / theatre), upcoming-only listings, rich search (name, venue, category, code, date range, price range).
- **Bookings** — atomic seat decrement + booking insert in one `BEGIN IMMEDIATE` transaction; total price frozen at booking time; sold-out / already-started events rejected with clear errors; oversell impossible even under concurrent requests (proven by tests).
- **Cancellations** — owner-only, before event start only, once only; seats returned atomically.
- **SPA** — responsive dashboard, search & filters, booking modal with live total, My Bookings page, admin console with event forms and seat top-ups.

---

## Getting started

Requires **Node.js ≥ 22.5** (for the built-in `node:sqlite` module).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env         
npm run migrate              
npm run seed                  
npm run dev                   
```

Demo accounts created by the seed:

| Account | Email | Password |
| --- | --- | --- |
| Admin | `admin@ticketvault.dev` | `Admin123!` |
| User | `user@ticketvault.dev` | `User1234!` |

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                   
```

Or, for a **single-port production setup** (backend serves the built SPA):

```bash
cd frontend && npm run build
cd ../backend && npm start     # http://localhost:4000 serves both API and SPA
```

### 3. Tests & reports

```bash
cd backend
npm test                       
npm run test:coverage        
npm run report             
```

An end-to-end smoke script is included at the repo root:

```bash
scripts/smoke-test.sh        
```

---

## API overview

All responses use a consistent error envelope: `{ "error": { "code", "message" } }`.

| Method & path | Auth | Description |
| --- | --- | --- |
| `POST /api/auth/register` | – | Create account, returns `{ token, user }` |
| `POST /api/auth/login` | – | Log in, returns `{ token, user }` |
| `GET /api/events` | JWT | All upcoming events (date ascending) |
| `GET /api/events/search` | JWT | Filter by `q`, `venue`, `category`, `code`, `minPrice`, `maxPrice`, `dateFrom`, `dateTo` |
| `POST /api/events` | Admin | Create event (unique code enforced) |
| `PUT /api/events/:id` | Admin | Update event (partial; code uniqueness enforced) |
| `DELETE /api/events/:id` | Admin | Delete event |
| `POST /api/events/:id/book` | JWT | `{ tickets }` → booking + decremented seats |
| `POST /api/events/:id/add-seats` | Admin | `{ seats }` → add seats |
| `GET /api/bookings/me` | JWT | My bookings with event details |
| `POST /api/bookings/:id/cancel` | JWT | Cancel (owner-only, before start, once) |

### Business rules (all covered by tests)

1. **Unique event code** — create/update with an existing code → `409 EVENT_CODE_TAKEN`.
2. **Ticket count** — whole number ≥ 1 and ≤ seats available, else `400` and seats unchanged.
3. **No past events** — past dates rejected at creation; booking a started event → `400 EVENT_ALREADY_STARTED`.
4. **Booking record** — stores user, event, tickets, total price (price at booking time × tickets), booked-at, status.
5. **Cancellation** — only the owner, only before start, only once; seats are returned to the event.
6. **Concurrency** — seat decrement and booking insert share one transaction; concurrent requests can never oversell.

---

## Screenshots

| Dashboard | Booking modal |
| --- | --- |
| ![Dashboard](docs/screenshots/01-events.png) | ![Booking modal](docs/screenshots/03-booking-modal.png) |

| My Bookings | Admin console |
| --- | --- |
| ![My Bookings](docs/screenshots/05-my-bookings.png) | ![Admin console](docs/screenshots/07-admin-console.png) |

| Search | Mobile (390px) |
| --- | --- |
| ![Search](docs/screenshots/08-search.png) | ![Mobile](docs/screenshots/09-mobile.png) |

Full set in [`docs/screenshots/`](docs/screenshots/).

---

## Project structure

```
backend/
  src/
    app.js                 # Express factory (supertest-friendly)
    server.js              # migrate-then-listen; serves frontend/dist when present
    config.js              # env-driven config with prod guard
    db/
      connection.js        # node:sqlite factory
      migrate.js           # numbered SQL migration runner
      migrations/001_*.sql # users, events, bookings schema
      seed.js              # idempotent demo data
    domain/
      eventService.js      # event repository + validation (zod)
      bookingService.js    # booking rules + atomic transactions
    middleware/
      auth.js              # requireAuth / requireAdmin (JWT)
      errors.js            # AppError helpers
      errorHandler.js      # JSON error envelope
    routes/
      auth.js events.js bookings.js
  test/                    # 61 tests across 6 suites
frontend/
  src/
    App.jsx                # shell, routing, header
    lib/  api.js auth.jsx  # API client + auth context
    pages/                 # Events, MyBookings, Admin, Login, Register
    components/            # EventCard, BookingModal
docs/
  test-report.md           # generated test report
  screenshots/
prompts/                   # AI chat history (see My AI Usage)
scripts/smoke-test.sh      # end-to-end HTTP smoke test
```

---

## My AI Usage

**Which AI tools I used**

- **ZCode (GLM, by Z.ai)** — the agent I built this whole assessment with, in a single
  sandboxed session. It reads like a pair programmer with terminal access: it can
  run commands, edit files, and execute tests.

**How I used it**

- **TDD scaffolding**: I asked it to write the failing test suites first
  (`test(auth)`, `test(events)`, `test(bookings)`), commit them RED, and only then
  implement services/routes to green. The commit history preserves that rhythm
  (`test(...): RED` → `feat(...): GREEN`).
- **Boilerplate and repetitive structures**: zod schemas, repository prepared
  statements, the Express app factory, the API client, and the Tailwind component
  classes were generated faster than I could type, then reviewed and adjusted.
- **Debugging**: two real bugs (a broken spread-merge in `toBookingDTO` that would
  have overwritten booking ids with event ids, and `db.transaction` being used
  although `node:sqlite` doesn't have it) were caught while wiring the code up;
  the fixes are visible in the follow-up commits.
- **Test report automation**: `scripts/generate-test-report.mjs` and the smoke
  test script were AI-written to make "test report" a reproducible artifact
  rather than a copy-paste of terminal output.
- **Infrastructure**: Vite/Tailwind configuration, the migration runner pattern,
  and the deployment packaging.

**What stayed mine**

- All architectural decisions: the `node:sqlite` choice (real persistence, no
  native build step), the domain/route split, the transaction strategy for
  oversell protection, error-envelope design, and every business-rule
  interpretation from the kata text.
- Every line was reviewed, many were rewritten, and I verified behaviour
  end-to-end myself (vitest suite, smoke script, browser walkthrough).

**Reflection**

AI shifted my role from typist to reviewer and architect. The biggest win was
not speed on happy paths but **noticing rule interactions early** — e.g. the
assistant flagged that cancelling must also be blocked for started events, and
that a cancelled booking must not be cancellable twice, both of which became
tests before they became code. The biggest risk is exactly the inverse: an
assistant will happily generate plausible-looking code with subtle bugs (the
spread-merge bug above came from its own first draft), so the value of a test
suite doubled as an AI-output filter — nothing merged unless the suite proved
it. I also kept the full chat history in [`prompts/`](prompts/) so the process
is auditable end to end.

Every commit made with AI assistance carries a
`Co-authored-by: ZCode (GLM) <AI@users.noreply.github.com>` trailer, as the
kata requires.

---