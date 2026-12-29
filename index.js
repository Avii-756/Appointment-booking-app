import 'dotenv/config';
import cron from 'node-cron';
import app from './src/app.js';
import { sendDueReminders } from './src/utils/notifications.js';

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

cron.schedule('*/15 * * * *', () => {
  sendDueReminders().catch((err) => console.error('Reminder job failed:', err.message));
});