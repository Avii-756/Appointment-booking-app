import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../src/app.js';
import pool from '../src/db/index.js';

function futureMonday() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const DATE = futureMonday();
const FIRST_SLOT = `${DATE}T03:30:00.000Z`; // 09:00 in Asia/Kolkata
const SECOND_SLOT = `${DATE}T04:00:00.000Z`;
const THIRD_SLOT = `${DATE}T04:30:00.000Z`;
const LAST_SLOT = `${DATE}T06:00:00.000Z`; // 11:30 in Asia/Kolkata

let staffId;
let serviceId;

async function newCustomer(name) {
  const agent = request.agent(app);
  const email = `${name}-${Date.now()}@test.com`;
  const registered = await agent
    .post('/auth/register')
    .send({ name, email, password: 'Password123' });
  await agent.post('/auth/login').send({ email, password: 'Password123' });
  return { agent, id: registered.body.id };
}

function getSlotsUrl() {
  return `/slots?staffId=${staffId}&serviceId=${serviceId}&date=${DATE}`;
}

function bookingBody(startAt) {
  return { staffId, serviceId, startAt };
}

beforeAll(async () => {
  await pool.query(
    `TRUNCATE appointments, time_off, working_hours, staff_services, services, users
     RESTART IDENTITY CASCADE`
  );
  const hash = await bcrypt.hash('Password123', 4);

  const staff = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Test Staff', 'staff@test.com', $1, 'staff') RETURNING id`,
    [hash]
  );
  staffId = staff.rows[0].id;

  const service = await pool.query(
    `INSERT INTO services (name, duration_minutes, price)
     VALUES ('Test Cut', 30, 100) RETURNING id`
  );
  serviceId = service.rows[0].id;

  await pool.query('INSERT INTO staff_services (staff_id, service_id) VALUES ($1, $2)', [
    staffId,
    serviceId,
  ]);
  await pool.query(
    `INSERT INTO working_hours (staff_id, weekday, start_time, end_time)
     VALUES ($1, 1, '09:00', '12:00')`,
    [staffId]
  );
});

beforeEach(async () => {
  await pool.query('DELETE FROM appointments');
});

afterAll(async () => {
  await pool.end();
});

describe('slots', () => {
  it('lists half-hour slots inside working hours only', async () => {
    const { agent } = await newCustomer('slots');
    const res = await agent.get(getSlotsUrl());

    expect(res.status).toBe(200);
    expect(res.body.slots).toHaveLength(6);
    expect(res.body.slots[0]).toBe(FIRST_SLOT);
    expect(res.body.slots.at(-1)).toBe(LAST_SLOT);
  });

  it('requires a login', async () => {
    const res = await request(app).get(getSlotsUrl());
    expect(res.status).toBe(401);
  });
});

describe('booking', () => {
  it('books a slot and removes it from the open list', async () => {
    const { agent } = await newCustomer('booker');

    const booked = await agent.post('/appointments').send(bookingBody(FIRST_SLOT));
    expect(booked.status).toBe(201);
    expect(booked.body.status).toBe('booked');

    const res = await agent.get(getSlotsUrl());
    expect(res.body.slots).toHaveLength(5);
    expect(res.body.slots).not.toContain(FIRST_SLOT);
  });

  it('lets exactly one of two simultaneous bookings succeed', async () => {
    const a = await newCustomer('racer-a');
    const b = await newCustomer('racer-b');

    const [r1, r2] = await Promise.all([
      a.agent.post('/appointments').send(bookingBody(FIRST_SLOT)),
      b.agent.post('/appointments').send(bookingBody(FIRST_SLOT)),
    ]);

    expect([r1.status, r2.status].sort()).toEqual([201, 409]);

    const count = await pool.query(
      `SELECT COUNT(*)::int AS n FROM appointments WHERE status <> 'cancelled'`
    );
    expect(count.rows[0].n).toBe(1);
  });

  it('is protected by the database even when the app is bypassed', async () => {
    const { agent, id } = await newCustomer('constraint');
    await agent.post('/appointments').send(bookingBody(FIRST_SLOT));

    await expect(
      pool.query(
        `INSERT INTO appointments (customer_id, staff_id, service_id, start_at, end_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, staffId, serviceId, `${DATE}T03:45:00.000Z`, `${DATE}T04:15:00.000Z`]
      )
    ).rejects.toMatchObject({ code: '23P01' });
  });

  it('does not let staff accounts book', async () => {
    const agent = request.agent(app);
    await agent.post('/auth/login').send({ email: 'staff@test.com', password: 'Password123' });

    const res = await agent.post('/appointments').send(bookingBody(FIRST_SLOT));
    expect(res.status).toBe(403);
  });
});

describe('changing appointments', () => {
  it('frees the slot again after a cancellation', async () => {
    const { agent } = await newCustomer('canceller');
    const booked = await agent.post('/appointments').send(bookingBody(FIRST_SLOT));

    const cancelled = await agent
      .patch(`/appointments/${booked.body.id}`)
      .send({ status: 'cancelled' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');

    const res = await agent.get(getSlotsUrl());
    expect(res.body.slots).toHaveLength(6);
    expect(res.body.slots).toContain(FIRST_SLOT);
  });

  it("hides one customer's appointment from another customer", async () => {
    const owner = await newCustomer('owner');
    const other = await newCustomer('other');
    const booked = await owner.agent.post('/appointments').send(bookingBody(FIRST_SLOT));

    const res = await other.agent
      .patch(`/appointments/${booked.body.id}`)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(404);
  });

  it('blocks customer changes less than 2 hours before the start', async () => {
    const { agent, id } = await newCustomer('late');
    const inserted = await pool.query(
      `INSERT INTO appointments (customer_id, staff_id, service_id, start_at, end_at)
       VALUES ($1, $2, $3, NOW() + interval '1 hour', NOW() + interval '90 minutes')
       RETURNING id`,
      [id, staffId, serviceId]
    );

    const res = await agent
      .patch(`/appointments/${inserted.rows[0].id}`)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(403);
  });

  it('reschedules to a free slot but not to a taken one', async () => {
    const a = await newCustomer('mover');
    const b = await newCustomer('blocker');
    const mine = await a.agent.post('/appointments').send(bookingBody(FIRST_SLOT));
    await b.agent.post('/appointments').send(bookingBody(SECOND_SLOT));

    const taken = await a.agent
      .patch(`/appointments/${mine.body.id}`)
      .send({ startAt: SECOND_SLOT });
    expect(taken.status).toBe(409);

    const free = await a.agent
      .patch(`/appointments/${mine.body.id}`)
      .send({ startAt: THIRD_SLOT });
    expect(free.status).toBe(200);
    expect(free.body.start_at).toBe(THIRD_SLOT);
  });
});