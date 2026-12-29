import 'dotenv/config';
import bcrypt from 'bcrypt';
import pool from './index.js';

const PASSWORD = 'Demo@12345';

const people = [
  { name: 'Demo Admin', email: 'admin@demo.example.com', role: 'admin' },
  { name: 'Anita Rao', email: 'anita@demo.example.com', role: 'staff' },
  { name: 'Dev Sharma', email: 'dev@demo.example.com', role: 'staff' },
  { name: 'Demo Customer', email: 'customer@demo.example.com', role: 'customer' },
];

const serviceList = [
  { name: 'Haircut', minutes: 30, price: 300 },
  { name: 'Consultation', minutes: 45, price: 600 },
];

async function seed() {
  const client = await pool.connect();
  try {
    const hash = await bcrypt.hash(PASSWORD, 10);
    await client.query('BEGIN');

    const ids = {};
    for (const p of people) {
      const result = await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
         RETURNING id`,
        [p.name, p.email, hash, p.role]
      );
      ids[p.email] = result.rows[0].id;
    }

    const serviceIds = [];
    for (const s of serviceList) {
      const existing = await client.query('SELECT id FROM services WHERE name = $1', [s.name]);
      if (existing.rows[0]) {
        serviceIds.push(existing.rows[0].id);
        continue;
      }
      const created = await client.query(
        'INSERT INTO services (name, duration_minutes, price) VALUES ($1, $2, $3) RETURNING id',
        [s.name, s.minutes, s.price]
      );
      serviceIds.push(created.rows[0].id);
    }

    for (const email of ['anita@demo.example.com', 'dev@demo.example.com']) {
      const staffId = ids[email];
      for (const serviceId of serviceIds) {
        await client.query(
          `INSERT INTO staff_services (staff_id, service_id) VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [staffId, serviceId]
        );
      }
      await client.query('DELETE FROM working_hours WHERE staff_id = $1', [staffId]);
      for (let weekday = 1; weekday <= 5; weekday++) {
        for (const [start, end] of [['09:00', '13:00'], ['14:00', '18:00']]) {
          await client.query(
            `INSERT INTO working_hours (staff_id, weekday, start_time, end_time)
             VALUES ($1, $2, $3, $4)`,
            [staffId, weekday, start, end]
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log('Demo data ready. All demo accounts use the password:', PASSWORD);
    for (const p of people) console.log(`  ${p.role.padEnd(8)} ${p.email}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();