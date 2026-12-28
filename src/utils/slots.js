import pool from '../db/index.js';

export const BUSINESS_TZ = process.env.BUSINESS_TZ || 'Asia/Kolkata';
const STEP_MINUTES = 30;

export async function getAvailableSlots(staffId, serviceId, date, excludeAppointmentId = null) {
  const service = await pool.query(
    `SELECT s.duration_minutes
     FROM services s
     JOIN staff_services ss ON ss.service_id = s.id
     JOIN users u ON u.id = ss.staff_id AND u.role = 'staff'
     WHERE s.id = $1 AND ss.staff_id = $2 AND s.active = TRUE`,
    [serviceId, staffId]
  );
  if (!service.rows[0]) return null;
  const duration = service.rows[0].duration_minutes;

  const windows = await pool.query(
    `SELECT ($2::date + start_time) AT TIME ZONE $3 AS start_at,
            ($2::date + end_time) AT TIME ZONE $3 AS end_at
     FROM working_hours
     WHERE staff_id = $1 AND weekday = EXTRACT(DOW FROM $2::date)::int
     ORDER BY start_time`,
    [staffId, date, BUSINESS_TZ]
  );

    const busy = await pool.query(
    `WITH day AS (
       SELECT $2::date::timestamp AT TIME ZONE $3 AS s,
              ($2::date + 1)::timestamp AT TIME ZONE $3 AS e
     )
     SELECT a.start_at, a.end_at FROM appointments a, day
     WHERE a.staff_id = $1 AND a.status <> 'cancelled'
       AND ($4::int IS NULL OR a.id <> $4::int)
       AND a.start_at < day.e AND a.end_at > day.s
     UNION ALL
     SELECT t.start_at, t.end_at FROM time_off t, day
     WHERE t.staff_id = $1 AND t.start_at < day.e AND t.end_at > day.s`,
    [staffId, date, BUSINESS_TZ, excludeAppointmentId]
  );

  const now = Date.now();
  const stepMs = STEP_MINUTES * 60000;
  const durationMs = duration * 60000;
  const slots = [];

  for (const w of windows.rows) {
    for (let t = w.start_at.getTime(); t + durationMs <= w.end_at.getTime(); t += stepMs) {
      if (t <= now) continue;
      const end = t + durationMs;
      const clash = busy.rows.some(
        (b) => t < b.end_at.getTime() && end > b.start_at.getTime()
      );
      if (!clash) slots.push(new Date(t).toISOString());
    }
  }

  return { durationMinutes: duration, slots };
}