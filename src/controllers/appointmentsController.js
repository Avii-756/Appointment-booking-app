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
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    if (err.code === '23P01') {
      return res.status(409).json({ error: 'That slot was just taken. Please choose another time' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

export async function listAppointments(req, res) {
  const { id, role } = req.user;
  const filter =
    role === 'customer' ? 'WHERE a.customer_id = $1' :
    role === 'staff' ? 'WHERE a.staff_id = $1' : '';
  const params = role === 'admin' ? [] : [id];

  try {
    const result = await pool.query(
      `SELECT a.id, a.start_at, a.end_at, a.status,
              s.name AS service, st.name AS staff, c.name AS customer
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users st ON st.id = a.staff_id
       JOIN users c ON c.id = a.customer_id
       ${filter}
       ORDER BY a.start_at`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}