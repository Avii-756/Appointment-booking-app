import { notifyAppointment } from '../utils/notifications.js';
import pool from '../db/index.js';
import { getAvailableSlots, BUSINESS_TZ } from '../utils/slots.js';

export async function createAppointment(req, res) {
  const { staffId, serviceId, startAt } = req.body;
  const start = new Date(startAt);

  if (!Number.isInteger(staffId) || !Number.isInteger(serviceId)) {
    return res.status(400).json({ error: 'staffId and serviceId must be whole numbers' });
  }
  if (Number.isNaN(start.getTime())) {
    return res.status(400).json({ error: 'startAt must be a valid date and time' });
  }

  try {
    const day = await pool.query(
      `SELECT ($1::timestamptz AT TIME ZONE $2)::date::text AS d`,
      [start.toISOString(), BUSINESS_TZ]
    );
    const result = await getAvailableSlots(staffId, serviceId, day.rows[0].d);
    if (!result) {
      return res.status(400).json({ error: 'This staff member does not offer that service' });
    }
    if (!result.slots.includes(start.toISOString())) {
      return res.status(409).json({ error: 'That time is not available' });
    }

    const end = new Date(start.getTime() + result.durationMinutes * 60000);
    const inserted = await pool.query(
      `INSERT INTO appointments (customer_id, staff_id, service_id, start_at, end_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, customer_id, staff_id, service_id, start_at, end_at, status`,
      [req.user.id, staffId, serviceId, start.toISOString(), end.toISOString()]
    );
    notifyAppointment(inserted.rows[0].id, 'confirmed');
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    if (err.code === '23P01') {
      return res.status(409).json({ error: 'That slot was just taken. Please choose another time' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

function isDate(v) {
  return (
    typeof v === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    new Date(`${v}T00:00:00Z`).toISOString().startsWith(v)
  );
}

export async function listAppointments(req, res) {
  const { id, role } = req.user;
  const { from, to } = req.query;
  const conditions = [];
  const params = [];

  if (role === 'customer') {
    params.push(id);
    conditions.push(`a.customer_id = $${params.length}`);
  }
  if (role === 'staff') {
    params.push(id);
    conditions.push(`a.staff_id = $${params.length}`);
  }
  if (from !== undefined) {
    if (!isDate(from)) {
      return res.status(400).json({ error: 'from must be a real date in YYYY-MM-DD format' });
    }
    params.push(from, BUSINESS_TZ);
    conditions.push(
      `a.start_at >= $${params.length - 1}::date::timestamp AT TIME ZONE $${params.length}`
    );
  }
  if (to !== undefined) {
    if (!isDate(to)) {
      return res.status(400).json({ error: 'to must be a real date in YYYY-MM-DD format' });
    }
    params.push(to, BUSINESS_TZ);
    conditions.push(
      `a.start_at < ($${params.length - 1}::date + 1)::timestamp AT TIME ZONE $${params.length}`
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const result = await pool.query(
      `SELECT a.id, a.staff_id, a.service_id, a.start_at, a.end_at, a.status,
              s.name AS service, st.name AS staff, c.name AS customer
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users st ON st.id = a.staff_id
       JOIN users c ON c.id = a.customer_id
       ${where}
       ORDER BY a.start_at`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

const CUTOFF_MS = 2 * 60 * 60 * 1000;

export async function updateAppointment(req, res) {
  const id = Number(req.params.id);
  const { status, startAt } = req.body;
  const { id: userId, role } = req.user;

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid appointment id' });
  }
  if ((status === undefined) === (startAt === undefined)) {
    return res.status(400).json({ error: 'Send either status or startAt, not both' });
  }
  if (status !== undefined && !['cancelled', 'completed', 'no_show'].includes(status)) {
    return res.status(400).json({ error: 'status must be cancelled, completed or no_show' });
  }

  try {
    const found = await pool.query(
      `SELECT id, customer_id, staff_id, service_id, start_at, status
       FROM appointments WHERE id = $1`,
      [id]
    );
    const appt = found.rows[0];
    const allowed =
      appt &&
      (role === 'admin' ||
        (role === 'customer' && appt.customer_id === userId) ||
        (role === 'staff' && appt.staff_id === userId));

    if (!allowed) {
      return res.status(404).json({ error: 'Appointment not found' });
    }
    if (appt.status !== 'booked') {
      return res.status(409).json({ error: 'Only booked appointments can be changed' });
    }

    const isCustomer = role === 'customer';
    if (isCustomer && status !== undefined && status !== 'cancelled') {
      return res.status(403).json({ error: 'Customers can only cancel or reschedule' });
    }
    if (isCustomer && appt.start_at.getTime() - Date.now() < CUTOFF_MS) {
      return res.status(403).json({
        error: 'Appointments can be changed only up to 2 hours before the start time',
      });
    }

    if (status !== undefined) {
      if (status !== 'cancelled' && appt.start_at.getTime() > Date.now()) {
        return res
          .status(400)
          .json({ error: 'You can only mark past appointments as completed or no-show' });
      }
      const updated = await pool.query(
        `UPDATE appointments SET status = $1 WHERE id = $2
         RETURNING id, staff_id, service_id, start_at, end_at, status`,
        [status, id]
      );
      if (status === 'cancelled') notifyAppointment(id, 'cancelled');
      return res.json(updated.rows[0]);
    }

    const start = new Date(startAt);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ error: 'startAt must be a valid date and time' });
    }

    const day = await pool.query(
      `SELECT ($1::timestamptz AT TIME ZONE $2)::date::text AS d`,
      [start.toISOString(), BUSINESS_TZ]
    );
    const result = await getAvailableSlots(appt.staff_id, appt.service_id, day.rows[0].d, appt.id);
    if (!result) {
      return res.status(400).json({ error: 'This staff member no longer offers that service' });
    }
    if (!result.slots.includes(start.toISOString())) {
      return res.status(409).json({ error: 'That time is not available' });
    }

    const end = new Date(start.getTime() + result.durationMinutes * 60000);
    const updated = await pool.query(
      `UPDATE appointments SET start_at = $1, end_at = $2, reminder_sent_at = NULL
       WHERE id = $3
       RETURNING id, staff_id, service_id, start_at, end_at, status`,
      [start.toISOString(), end.toISOString(), id]
    );
    notifyAppointment(id, 'rescheduled');
    res.json(updated.rows[0]);
  } catch (err) {
    if (err.code === '23P01') {
      return res.status(409).json({ error: 'That slot was just taken. Please choose another time' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}