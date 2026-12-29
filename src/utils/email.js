import 'dotenv/config';
import nodemailer from 'nodemailer';

const { EMAIL_USER, EMAIL_PASS } = process.env;

const transporter =
  EMAIL_USER && EMAIL_PASS
    ? nodemailer.createTransport({
        service: 'gmail',
        auth: { user: EMAIL_USER, pass: EMAIL_PASS },
      })
    : null;

export async function sendEmail(to, subject, text) {
  if (!transporter) {
    console.log(`[email not configured] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return true;
  }
  try {
    await transporter.sendMail({
      from: `"Appointment Booking" <${EMAIL_USER}>`,
      to,
      subject,
      text,
    });
    return true;
  } catch (err) {
    console.error('Email failed:', err.message);
    return false;
  }
}