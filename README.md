# 🎟️ TicketVault: Event Ticket Booking System

A full stack event ticket booking system built for the **Incubyte TDD Kata**. It includes a RESTful Node.js/Express API backed by SQLite, JWT authentication, and a React + Tailwind single-page application, developed using Test Driven Development (TDD).

| | |
| --- | --- |
| **Backend** | Node.js 22+, Express 4, `node:sqlite` (real file-backed SQLite, no native dependencies), zod validation, jsonwebtoken, bcryptjs |
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, react-router 6 |
| **Testing** | Vitest + supertest: **61 tests, 92.85% statement coverage** ([test report](docs/test-report.md)) |
| **Database** | SQLite via Node's built-in `node:sqlite` module: real persistence, zero native compilation |
| **Development Process** | Test Driven Development (Red, Green, Refactor visible in commit history), conventional commits |

## Features

- **Authentication:** Register and log in with bcrypt-hashed passwords and JWT tokens. Includes protected routes and admin roles.
- **Events:** Admin CRUD operations with unique event codes, categories (concert, conference, sports, theatre), upcoming event listings, and advanced search by name, venue, category, code, date range, and price range.
- **Bookings:** Atomic seat decrement and booking insertion in one `BEGIN IMMEDIATE` transaction. Total price is fixed at booking time. Sold-out and already-started events are rejected. Concurrent requests cannot oversell tickets.
- **Cancellations:** Only the booking owner can cancel, only before the event starts, and only once. Cancelled seats are returned automatically.
- **SPA:** Responsive dashboard, search and filters, booking modal with live total calculation, My Bookings page, and admin console with event forms and seat management.

## Getting Started

Requires **Node.js ≥ 22.5** for the built-in `node:sqlite` module.

### 1. Backend Setup

Open the project in VS Code and navigate to the backend folder:

```bash
cd backend
npm install
npm run migrate
npm run seed
npm run dev
```

Create your `.env` file by copying `.env.example`.

For Windows Command Prompt:

```cmd
copy .env.example .env
```

For Linux or macOS:

```bash
cp .env.example .env
```

### Demo Accounts

The seed command creates the following accounts:

| Account | Email | Password |
| --- | --- | --- |
| Admin | `admin@ticketvault.dev` | `Admin123!` |
| User | `user@ticketvault.dev` | `User1234!` |

### 2. Frontend Setup

Open a second terminal and navigate to the frontend folder:

```bash
cd frontend
npm install
npm run dev
```

Open the Vite development URL in your browser:

```text
http://localhost:5173
```

Keep both backend and frontend terminals running while using the application.

### 3. Production Setup

To run the application using a single port, build the frontend first:

```bash
cd frontend
npm run build
```

Then start the backend:

```bash
cd ../backend
npm start
```

The application will be available at:

```text
http://localhost:4000
```

The backend serves both the API and the built frontend application.

### 4. Running Tests and Generating Reports

Navigate to the backend folder:

```bash
cd backend
```

Run the test suite:

```bash
npm test
```

Generate the test coverage report:

```bash
npm run test:coverage
```

Generate the test report:

```bash
npm run report
```

An end-to-end smoke test script is also included in the project root:

```bash
scripts/smoke-test.sh
```

## API Overview

All API responses use a consistent error format:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  }
}
```

| Method & Path | Authentication | Description |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Create an account and return `{ token, user }` |
| `POST /api/auth/login` | Public | Log in and return `{ token, user }` |
| `GET /api/events` | JWT | Get all upcoming events, sorted by date |
| `GET /api/events/search` | JWT | Search using `q`, `venue`, `category`, `code`, `minPrice`, `maxPrice`, `dateFrom`, and `dateTo` |
| `POST /api/events` | Admin | Create an event with a unique event code |
| `PUT /api/events/:id` | Admin | Update an event and enforce code uniqueness |
| `DELETE /api/events/:id` | Admin | Delete an event |
| `POST /api/events/:id/book` | JWT | Book tickets using `{ tickets }` and decrement available seats |
| `POST /api/events/:id/add-seats` | Admin | Add seats using `{ seats }` |
| `GET /api/bookings/me` | JWT | Get personal bookings with event details |
| `POST /api/bookings/:id/cancel` | JWT | Cancel a booking before the event starts |

## Business Rules

All business rules are covered by automated tests.

1. **Unique Event Code:** Creating or updating an event with an existing code returns `409 EVENT_CODE_TAKEN`.
2. **Ticket Count:** The number of tickets must be a whole number greater than or equal to 1 and cannot exceed available seats. Invalid requests return `400` without changing seat availability.
3. **No Past Events:** Past event dates are rejected during creation. Booking an event that has already started returns `400 EVENT_ALREADY_STARTED`.
4. **Booking Record:** Each booking stores the user, event, ticket count, total price, booking date, and status. The price is fixed at the time of booking.
5. **Cancellation:** Only the booking owner can cancel a booking, and only before the event starts. A booking cannot be cancelled more than once. Available seats are restored after cancellation.
6. **Concurrency:** Seat deduction and booking creation happen within the same database transaction. Concurrent requests cannot oversell tickets.

## Screenshots

| Dashboard | Booking Modal |
| --- | --- |
| ![Dashboard](docs/screenshots/01-events.png) | ![Booking modal](docs/screenshots/03-booking-modal.png) |

| My Bookings | Admin Console |
| --- | --- |
| ![My Bookings](docs/screenshots/05-my-bookings.png) | ![Admin console](docs/screenshots/07-admin-console.png) |

| Search | Mobile (390px) |
| --- | --- |
| ![Search](docs/screenshots/08-search.png) | ![Mobile](docs/screenshots/09-mobile.png) |

The complete screenshot collection is available in [`docs/screenshots/`](docs/screenshots/).

## Project Structure

```text
backend/
  src/
    app.js                  # Express application factory
    server.js               # Database migration and server startup
    config.js               # Environment-based configuration
    db/
      connection.js         # SQLite connection
      migrate.js            # Numbered SQL migration runner
      migrations/
        001_*.sql           # Users, events, and bookings schema
      seed.js               # Demo data
    domain/
      eventService.js       # Event repository and validation
      bookingService.js     # Booking rules and transactions
    middleware/
      auth.js               # Authentication and admin authorization
      errors.js             # Application error helpers
      errorHandler.js       # JSON error responses
    routes/
      auth.js
      events.js
      bookings.js
  test/                     # 61 tests across 6 suites

frontend/
  src/
    App.jsx                 # Application layout and routing
    lib/
      api.js                # API client
      auth.jsx              # Authentication context
    pages/                  # Events, MyBookings, Admin, Login, Register
    components/             # EventCard, BookingModal

docs/
  test-report.md            # Generated test report
  screenshots/              # Application screenshots

scripts/
  smoke-test.sh             # End-to-end HTTP smoke test
```


---

## My AI Usage

**Which AI tools I used**

- **ZCode (GLM, by Z.ai)** : the agent I built this whole assessment with, in a single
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
  although `node:sqlite` doesn't have it) were caught by the tests during the
  build and fixed before the suites passed.
- **Test report automation**: `backend/scripts/generate-test-report.mjs` and
  the root `scripts/smoke-test.sh` were AI-written to make "test report" a
  reproducible artifact rather than a copy-paste of terminal output.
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
not speed on happy paths but **noticing rule interactions early** : e.g. the
assistant flagged that cancelling must also be blocked for started events, and
that a cancelled booking must not be cancellable twice, both of which became
tests before they became code. The biggest risk is exactly the inverse: an
assistant will happily generate plausible-looking code with subtle bugs (the
spread-merge bug above came from its own first draft), so the value of a test
suite doubled as an AI-output filter : nothing merged unless the suite proved
it. I also kept the full chat history in [`prompts/`](prompts/) so the process
is auditable end to end.

---

## Submission extras

- **Test report**: [`docs/test-report.md`](docs/test-report.md) : 61/61 passing,
  92.85% statements, 90.11% branches.
- **AI chat history**: [`prompts/`](prompts/) : the full session, exported unedited.
