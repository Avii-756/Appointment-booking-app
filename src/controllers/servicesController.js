import pool from '../db/index.js';

export async function listServices(req, res) {
  try {
    const where = req.user.role === 'admin' ? '' : 'WHERE active = TRUE';
    const result = await pool.query(
      `SELECT id, name, duration_minutes, price, active FROM services ${where} ORDER BY name`,
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

export async function createService(req, res) {
  const { name, duration_minutes, price } = req.body;

  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }
  if (!Number.isInteger(duration_minutes) || duration_minutes <= 0) {
    return res
      .status(400)
      .json({ error: 'Duration must be a positive whole number of minutes' });
  }
  if (typeof price !== 'number' || price < 0) {
    return res.status(400).json({ error: 'Price must be 0 or more' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO services (name, duration_minutes, price)
       VALUES ($1, $2, $3)
       RETURNING id, name, duration_minutes, price, active`,
      [name.trim(), duration_minutes, price],
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}

export async function updateService(req, res) {
  const id = Number(req.params.id);
  const { name, duration_minutes, price, active } = req.body;

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid service id' });
  }
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    return res.status(400).json({ error: 'Invalid name' });
  }
  if (
    duration_minutes !== undefined &&
    (!Number.isInteger(duration_minutes) || duration_minutes <= 0)
  ) {
    return res.status(400).json({ error: 'Invalid duration' });
  }
  if (price !== undefined && (typeof price !== 'number' || price < 0)) {
    return res.status(400).json({ error: 'Invalid price' });
  }
  if (active !== undefined && typeof active !== 'boolean') {
    return res.status(400).json({ error: 'Active must be true or false' });
  }

  try {
    const result = await pool.query(
      `UPDATE services
       SET name = COALESCE($1, name),
           duration_minutes = COALESCE($2, duration_minutes),
           price = COALESCE($3, price),
           active = COALESCE($4, active)
       WHERE id = $5
       RETURNING id, name, duration_minutes, price, active`,
      [name?.trim(), duration_minutes, price, active, id],
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Service not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}
