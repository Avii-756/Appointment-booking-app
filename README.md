# Appointment Booking System

[![CI](https://github.com/Avii-756/Appointment-booking-app/actions/workflows/ci.yml/badge.svg)](https://github.com/Avii-756/Appointment-booking-app/actions/workflows/ci.yml)

A full-stack web app where customers book appointments with staff at a clinic or salon, and the business manages services, schedules and bookings. Customers only ever see slots that are truly free, and the database makes a double booking impossible.

**Live demo:** https://appointment-booking-app-liart.vercel.app

> The backend runs on a free hosting plan that sleeps when idle. The first request after a quiet period can take up to a minute, so please wait for it.

## Demo accounts

All demo accounts use the password `Demo@12345`.

| Role | Email | What to try |
|---|---|---|
| Customer | `customer@demo.example.com` | Book a slot, then reschedule and cancel it |
| Staff | `anita@demo.example.com` | View your schedule, set hours and time off |
| Admin | `admin@demo.example.com` | Manage services, staff and every appointment |

## Screenshots

Add your own screenshots to `docs/screenshots/` and update these lines.

| Booking page | My bookings | Staff calendar |
|---|---|---|
| ![Booking](docs/screenshots/booking.jpeg) | ![My bookings](docs/screenshots/my-bookings.jpeg) | ![Calendar](docs/screenshots/calendar.jpeg) |

The database rejecting an overlapping appointment, even when the app is bypassed:

![Exclusion constraint error](docs/screenshots/double-booking-error.png)

## Features

**Customers**
- Register and log in
- Choose a service, a staff member and a date, then see only open slots
- Book, reschedule or cancel up to 2 hours before the start time
- Email confirmations, change notices and a reminder 24 hours ahead

**Staff**
- Set weekly working hours, including split shifts for breaks
- Add time off, which removes those times from customer booking
- Weekly calendar with Completed, No-show and Cancel actions

**Admin**
- Add, edit and deactivate services
- Add staff accounts and link them to services
- View and manage every appointment

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, Vite, React Router |
| Backend | Node.js, Express (REST API) |
| Database | PostgreSQL on Neon |
| Auth | JWT in HTTP-only cookies, bcrypt |
| Email and jobs | Nodemailer, node-cron |
| Testing | Vitest, Supertest |
| CI | GitHub Actions (tests, lint and build on every push) |
| Hosting | Vercel (frontend), Render (backend), Neon (database) |

## Design decisions

**Double bookings are blocked by the database, not just the code.** The `appointments` table has an exclusion constraint on the staff member and the time range, so PostgreSQL rejects any overlapping, non-cancelled appointment. The app also checks the slot first to give friendly messages, but when two requests arrive at the same moment, the constraint is what guarantees only one succeeds. An automated test fires two simultaneous bookings and checks that exactly one wins.

**Times are stored in UTC.** Working hours are interpreted in the business time zone, and the browser shows times in the user's local time zone.

**Slots are calculated, not stored.** Open slots come from working hours, the service duration, existing appointments and time off, so changing someone's hours never leaves stale slots behind.

**Services are deactivated, not deleted.** Past appointments keep pointing at a real service.

**Ownership is enforced on the server.** Someone who requests an appointment that isn't theirs gets a 404, so the API doesn't reveal that it exists. The 2-hour cutoff applies to customers on the server, not only in the interface.

**One website, two hosts.** The frontend proxies `/api` requests to the backend, so the login cookie stays first-party and isn't blocked by browsers.

**Reminders can't send twice.** The reminder job marks appointments as reminded in one atomic update before sending, and clears the mark if the email fails so the next run retries.

## API overview

| Method and path | Purpose | Access |
|---|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/logout` | Account access | Public |
| `GET /auth/me` | Current user | Logged in |
| `GET, POST, PATCH /services` | List and manage services | Admin manages |
| `GET, POST /staff` | List staff, add staff | Admin adds |
| `GET, PUT /staff/:id/hours` | Weekly working hours | Staff or admin |
| `POST /staff/:id/time-off` | Add time off | Staff or admin |
| `GET /slots?staffId&serviceId&date` | Open slots for a day | Logged in |
| `GET, POST /appointments` | List and book | Customers book |
| `PATCH /appointments/:id` | Reschedule, cancel or update status | Owner, staff or admin |

## Run it locally

You need Node.js 22 or newer and a PostgreSQL database, such as a free Neon project.

1. Clone the repo and install the backend and frontend dependencies:
   ```
   npm install
   cd client
   npm install
   cd ..
   ```
2. Create a `.env` file in the project root:
   ```
   PORT=5000
   DATABASE_URL=postgresql://...
   JWT_SECRET=a-long-random-string
   BUSINESS_TZ=Asia/Kolkata
   TEST_DATABASE_URL=postgresql://...a separate test database...
   ```
   Optional: `EMAIL_USER` and `EMAIL_PASS` (a Gmail app password) to send real emails. Without them, emails are printed in the server log.
3. Run the SQL in `src/db/schema.sql` against your database, then load the demo data:
   ```
   npm run seed
   ```
4. Start the backend and the frontend in two terminals:
   ```
   npm run dev
   ```
   ```
   cd client
   npm run dev
   ```
5. Open http://localhost:5173.

## Tests

```
npm test
```

The automated tests run against a separate database and cover slot calculation, booking, simultaneous bookings, the database constraint, cancellation, rescheduling and the 2-hour cutoff. The tests wipe their database on every run, so `TEST_DATABASE_URL` must never point at real data.

## Deployment notes

- Render's free plan blocks outgoing SMTP ports, so the live demo prints emails in the server log instead of sending them. Email sending works with SMTP credentials on a paid plan or through an email provider's HTTP API.
- The reminder job runs only while the backend is awake, so reminders are unreliable on a free plan that sleeps.

## Possible improvements

- Edit a staff member's services after creating them
- Email provider API (instead of SMTP) for the free hosting tier
- Online payments, a waitlist and Google Calendar sync
- Multiple locations
