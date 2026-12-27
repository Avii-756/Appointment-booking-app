import bcrypt from 'bcrypt';
import pool from '../db/index.js';

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function canManage(req) {
  return req.user.role === 'admin' || req.user.id === Number(req.params.id);
}

async function isStaff(id) {
  const result = await pool.query(
    `SELECT 1 FROM users WHERE id = $1 AND role = 'staff'`,
    [id],
  );
  return result.rowCount > 0;
}

export async function createStaff(req, res) {
  const { name, email, password, serviceIds = [] } = req.body;

  if (
    ![name, email, password].every((v) => typeof v === 'string' && v.trim())
  ) {
    return res
      .status(400)
      .json({ error: 'Name, email and password are required' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email address' });
  }
  if (password.length < 8) {
    return res
      .status(400)
      .json({ error: 'Password must be at least 8 characters' });
  }
  if (!Array.isArray(serviceIds) || !serviceIds.every(Number.isInteger)) {
    return res
      .status(400)
      .json({ error: 'serviceIds must be a list of whole numbers' });
  }

  const client = await pool.connect();
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    await client.query('BEGIN');
    const user = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'staff')
       RETURNING id, name, email, role`,
      [name.trim(), email.trim().toLowerCase(), passwordHash],
    );
    await client.query(
      `INSERT INTO staff_services (staff_id, service_id)
       SELECT $1, UNNEST($2::int[])`,
      [user.rows[0].id, serviceIds],
    );
    await client.query('COMMIT');
    res.status(201).json({ ...user.rows[0], serviceIds });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already registered' });
    }
    if (err.code === '23503') {
      return res
        .status(400)
        .json({ error: 'One of the services does not exist' });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  } finally {
    client.release();
  }
}

export async function listStaff(req, res) {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name,
              COALESCE(
                json_agg(json_build_object('id', s.id, 'name', s.name))
                  FILTER (WHERE s.id IS NOT NULL),
                '[]'
              ) AS services
       FROM users u
       LEFT JOIN staff_services ss ON ss.staff_id = u.id
       LEFT JOIN services s ON s.id = ss.service_id AND s.active = TRUE
       WHERE u.role = 'staff'
       GROUP BY u.id
       ORDER BY u.name`,
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

export async function getHours(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid staff id' });
  }
  try {
    const result = await pool.query(
      `SELECT weekday, to_char(start_time, 'HH24:MI') AS "startTime",
              to_char(end_time, 'HH24:MI') AS "endTime"
       FROM working_hours WHERE staff_id = $1
       ORDER BY weekday, start_time`,
      [id],
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

export async function setHours(req, res) {
  const id = Number(req.params.id);
  const { hours } = req.body;

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid staff id' });
  }
  if (!canManage(req)) {
    return res
      .status(403)
      .json({ error: 'You can only change your own hours' });
  }
  if (!Array.isArray(hours)) {
    return res.status(400).json({ error: 'hours must be a list' });
  }

  for (const h of hours) {
    if (!Number.isInteger(h.weekday) || h.weekday < 0 || h.weekday > 6) {
      return res
        .status(400)
        .json({ error: 'weekday must be 0 (Sunday) to 6 (Saturday)' });
    }
    if (
      !TIME_RE.test(h.startTime) ||
      !TIME_RE.test(h.endTime) ||
      h.endTime <= h.startTime
    ) {
      return res
        .status(400)
        .json({ error: 'Times must be HH:MM, with the end after the start' });
    }
  }

  const sorted = [...hours].sort(
    (a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime),
  );
  for (let i = 1; i < sorted.length; i++) {
    if (
      sorted[i].weekday === sorted[i - 1].weekday &&
      sorted[i].startTime < sorted[i - 1].endTime
    ) {
      return res
        .status(400)
        .json({ error: 'Working hours on the same day overlap' });
    }
  }

  const client = await pool.connect();
  try {
    if (!(await isStaff(id))) {
      return res.status(404).json({ error: 'Staff member not found' });
    }
    await client.query('BEGIN');
    await client.query('DELETE FROM working_hours WHERE staff_id = $1', [id]);
    for (const h of sorted) {
      await client.query(
        `INSERT INTO working_hours (staff_id, weekday, start_time, end_time)
         VALUES ($1, $2, $3, $4)`,
        [id, h.weekday, h.startTime, h.endTime],
      );
    }
    await client.query('COMMIT');
    res.json({ staffId: id, hours: sorted });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  } finally {
    client.release();
  }
}

export async function addTimeOff(req, res) {
  const id = Number(req.params.id);
  const { startAt, endAt } = req.body;

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid staff id' });
  }
  if (!canManage(req)) {
    return res
      .status(403)
      .json({ error: 'You can only change your own time off' });
  }

  const start = new Date(startAt);
  const end = new Date(endAt);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    end <= start
  ) {
    return res
      .status(400)
      .json({
        error:
          'startAt and endAt must be valid dates, with the end after the start',
      });
  }

  try {
    if (!(await isStaff(id))) {
      return res.status(404).json({ error: 'Staff member not found' });
    }
    const result = await pool.query(
      `INSERT INTO time_off (staff_id, start_at, end_at)
       VALUES ($1, $2, $3)
       RETURNING id, staff_id, start_at, end_at`,
      [id, start.toISOString(), end.toISOString()],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}
