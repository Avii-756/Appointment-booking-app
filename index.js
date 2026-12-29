import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pool from './src/db/index.js';
import authRoutes from './src/routes/authRoutes.js';
import servicesRoutes from './src/routes/servicesRoutes.js';
import staffRoutes from './src/routes/staffRoutes.js';
import slotsRoutes from './src/routes/slotsRoutes.js';
import appointmentsRoutes from './src/routes/appointmentsRoutes.js';
import cron from 'node-cron';
import { sendDueReminders } from './src/utils/notifications.js';

const app = express();
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use('/auth', authRoutes);
app.use('/services', servicesRoutes);
app.use('/staff', staffRoutes);
app.use('/slots', slotsRoutes);
app.use('/appointments', appointmentsRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/db-test', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ connected: true, time: result.rows[0].now });
  } catch (err) {
    console.error(err);
    res.status(500).json({ connected: false, error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
cron.schedule('*/15 * * * *', () => {
  sendDueReminders().catch((err) => console.error('Reminder job failed:', err.message));
});
