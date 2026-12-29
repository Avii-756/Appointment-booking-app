import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pool from './db/index.js';
import authRoutes from './routes/authRoutes.js';
import servicesRoutes from './routes/servicesRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import slotsRoutes from './routes/slotsRoutes.js';
import appointmentsRoutes from './routes/appointmentsRoutes.js';

const app = express();
app.set('trust proxy', 1);
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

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

app.use('/auth', authRoutes);
app.use('/services', servicesRoutes);
app.use('/staff', staffRoutes);
app.use('/slots', slotsRoutes);
app.use('/appointments', appointmentsRoutes);

export default app;