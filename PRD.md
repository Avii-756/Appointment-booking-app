# Appointment Booking System: Product Requirements Document (PRD)

Version 1.0 · 23 December 2026 · Status: Draft

## 1. Summary

The Appointment Booking System is a web app that lets customers of a small service business, such as a clinic, salon or tutoring centre, book appointments online without calling or messaging. Staff manage their own availability, and an admin runs services and bookings. The core promise is simple: customers only ever see slots that are truly free, and no slot can be booked twice.

## 2. Problem and opportunity

Small businesses usually take bookings by phone or chat. This causes missed calls, double bookings, forgotten appointments and time wasted on back-and-forth messages. Customers cannot see availability, and staff keep schedules in notebooks or spreadsheets.

A lightweight booking app removes these problems without the cost and complexity of large enterprise scheduling software.

## 3. Goals and non-goals

**Goals**

- Let customers book, reschedule and cancel in under two minutes.
- Eliminate double bookings completely.
- Reduce no-shows through automatic email reminders.
- Give staff and admin a clear daily and weekly view of appointments.

**Non-goals for version 1**

- Online payments, waitlists, multiple branches, Google Calendar sync and a native mobile app.

## 4. Target users

| Persona                  | Description                                                        | Main need                                            |
| ------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------- |
| Customer (Riya, 24)      | Books a haircut or check-up from her phone, often after work hours | See open times and book without calling              |
| Staff member (Dr. Mehta) | Works fixed hours with breaks and occasional leave                 | Control availability and see today’s schedule        |
| Admin (clinic owner)     | Runs the business and manages the team                             | Manage services, staff and all bookings in one place |

## 5. User stories

| ID   | As a...  | I want to...                                               | So that...                             | Priority |
| ---- | -------- | ---------------------------------------------------------- | -------------------------------------- | -------- |
| US1  | Customer | Create an account and log in                               | My bookings are saved and private      | Must     |
| US2  | Customer | Pick a service, staff member and date, then see open slots | I choose a time that suits me          | Must     |
| US3  | Customer | Book a slot and get a confirmation email                   | I know it is confirmed                 | Must     |
| US4  | Customer | Reschedule or cancel up to 2 hours before                  | Plans can change without calling       | Must     |
| US5  | Customer | Receive a reminder 24 hours before                         | I don’t forget                         | Should   |
| US6  | Staff    | Set weekly hours, breaks and days off                      | Customers only book when I’m available | Must     |
| US7  | Staff    | View my appointments by day and week                       | I can plan my work                     | Should   |
| US8  | Staff    | Mark appointments completed or no-show                     | Records stay accurate                  | Should   |
| US9  | Admin    | Add and edit services with duration and price              | The catalogue stays current            | Must     |
| US10 | Admin    | Add staff and assign them services                         | Customers see the right providers      | Must     |
| US11 | Admin    | View and manage all appointments                           | I can fix problems quickly             | Should   |
| US12 | Admin    | See bookings, cancellations and no-shows                   | I understand how the business is doing | Could    |

## 6. Scope and feature requirements

**Accounts and roles.** Registration, login and logout. Three roles (customer, staff, admin) with access limited to what each role needs. Customers see only their own bookings.

**Services and staff.** Admin creates services (name, duration, price, active flag) and staff accounts, and links each staff member to the services they perform.

**Availability.** Staff set working hours per weekday, including split shifts for breaks, and add time off. The system calculates open slots from working hours, service duration, existing bookings and time off.

**Booking.** Customers choose a service, staff member and date, then select an open slot. The booking is confirmed instantly. If two people select the same slot, the first succeeds and the second sees a clear message and fresh options.

**Changes and cancellations.** Customers can reschedule or cancel until 2 hours before the start time. After that, only staff or admin can change the appointment.

**Notifications.** Emails for confirmation, reschedule, cancellation and a reminder 24 hours before.

**Calendar and status.** Day and week views for staff and admin. Appointments have the statuses booked, completed, cancelled and no-show.

## 7. User flow

1. The customer logs in and chooses a service.
2. They pick a staff member and a date.
3. The app shows only open slots in the customer’s local time zone.
4. They select a slot and confirm.
5. The system saves the booking and sends a confirmation email.
6. A reminder email is sent 24 hours before the appointment.
7. The customer can reschedule or cancel from their bookings page until the 2-hour cutoff.

## 8. Non-functional requirements

- **Reliability:** overlapping appointments for one staff member are blocked by a database constraint, including simultaneous requests.
- **Time zones:** times are stored in UTC and shown in the user’s local time. Working hours follow the business’s time zone.
- **Security:** hashed passwords, server-side validation, role checks on every endpoint and HTTP-only cookies for sessions.
- **Performance:** typical requests respond within 1 second under light load.
- **Usability:** the app works on phones and desktops, and the booking flow takes no more than four steps.

## 9. Success metrics

| Metric                                            | Target          |
| ------------------------------------------------- | --------------- |
| Double bookings                                   | 0               |
| Time to complete a booking                        | Under 2 minutes |
| Reminder emails delivered on schedule             | At least 95%    |
| Booking API response time                         | Under 1 second  |
| Automated test coverage of booking and slot logic | At least 80%    |

As a portfolio project, these are measured with test data and automated tests rather than real traffic.

## 10. Technical approach

React with Vite for the frontend, Node.js with Express for a REST API, and PostgreSQL for data. Authentication uses JWT in HTTP-only cookies with bcrypt. Nodemailer sends emails and node-cron schedules reminders. Tests use Vitest and Supertest. The app deploys to Vercel (frontend), Render (backend) and Neon (database).

Main tables: users, services, staff\_services, working\_hours, time\_off and appointments.

## 11. Release plan

Estimates assume about 10 to 15 hours of work a week.

| Phase | Weeks | Deliverable                           |
| ----- | ----- | ------------------------------------- |
| 1     | 1     | Database, authentication and roles    |
| 2     | 2     | Services, staff and working hours     |
| 3     | 3     | Slot calculation and booking          |
| 4     | 4     | Reschedule, cancel and calendar views |
| 5     | 5     | Emails, tests and responsive design   |
| 6     | 6     | Deployment, README and demo data      |

## 12. Risks and open questions

| Risk or question                                      | Mitigation or decision needed                              |
| ----------------------------------------------------- | ---------------------------------------------------------- |
| Free hosting sleeps when idle and may delay reminders | Use a scheduled ping, or accept delays in the demo         |
| Time zone and daylight saving errors                  | Store UTC and write tests around boundary dates            |
| Concurrent booking race conditions                    | Use a database constraint and a transaction                |
| SQL is new to the developer                           | Learn basic SQL in week 1                                  |
| Which business type should the demo use?              | Pick one, such as a clinic, to keep the wording consistent |

## 13. Acceptance criteria

- Two simultaneous requests for one slot produce exactly one booking.
- Booked times and time off never appear as open slots.
- A customer cannot view or change another customer’s appointment.
- Cancellation and rescheduling are blocked inside the 2-hour cutoff for customers.
- The deployed app completes the full flow from registration to cancellation.
