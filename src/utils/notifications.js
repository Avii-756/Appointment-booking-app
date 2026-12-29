import pool from '../db/index.js';
import { BUSINESS_TZ } from './slots.js';
import { sendEmail } from './email.js';

function formatWhen(date) {
  return new Date(date).toLocaleString('en-IN', {
    timeZone: BUSINESS_TZ,
    dateStyle: 'full',
    timeStyle: 'short',
  });
}

const templates = {
  confirmed: (a) => ({
    subject: 'Your appointment is confirmed',
    text: `Hi ${a.customer_name},\n\nYour ${a.service} with ${a.staff_name} is booked for ${formatWhen(a.start_at)} (${BUSINESS_TZ}).\n\nYou can reschedule or cancel up to 2 hours before the start time.`,
  }),
  rescheduled: (a) => ({
    subject: 'Your appointment was rescheduled',
    text: `Hi ${a.customer_name},\n\nYour ${a.service} with ${a.staff_name} is now on ${formatWhen(a.start_at)} (${BUSINESS_TZ}).`,
  }),
  cancelled: (a) => ({
    subject: 'Your appointment was cancelled',
    text: `Hi ${a.customer_name},\n\nYour ${a.service} with ${a.staff_name} on ${formatWhen(a.start_at)} (${BUSINESS_TZ}) has been cancelled.`,
  }),
  reminder: (a) => ({
    subject: 'Reminder: your appointment is coming up',
    text: `Hi ${a.customer_name},\n\nThis is a reminder of your ${a.service} with ${a.staff_name} on ${formatWhen(a.start_at)} (${BUSINESS_TZ}).`,
  }),
};

export async function notifyAppointment(id, type) {
  try {
    const result = await pool.query(
      `SELECT a.start_at, s.name AS service, st.name AS staff_name,
              c.name AS customer_name, c.email AS customer_email
       FROM appointments a
       JOIN services s ON s.id = a.service_id
       JOIN users st ON st.id = a.staff_id
       JOIN users c ON c.id = a.customer_id
       WHERE a.id = $1`,
      [id]
    );
    const appt = result.rows[0];
    if (!appt) return true;

    const { subject, text } = templates[type](appt);
    return await sendEmail(appt.customer_email, subject, text);
  } catch (err) {
    console.error('Notification failed:', err.message);
    return false;
  }
}

export async function sendDueReminders() {
  const claimed = await pool.query(
    `UPDATE appointments
     SET reminder_sent_at = NOW()
     WHERE status = 'booked'
       AND reminder_sent_at IS NULL
       AND start_at > NOW()
       AND start_at <= NOW() + interval '24 hours'
     RETURNING id`
  );

  for (const { id } of claimed.rows) {
    const sent = await notifyAppointment(id, 'reminder');
    if (!sent) {
      await pool.query('UPDATE appointments SET reminder_sent_at = NULL WHERE id = $1', [id]);
    }
  }
}