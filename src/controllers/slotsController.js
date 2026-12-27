import { getAvailableSlots, BUSINESS_TZ } from '../utils/slots.js';

export async function getSlots(req, res) {
  const staffId = Number(req.query.staffId);
  const serviceId = Number(req.query.serviceId);
  const { date } = req.query;

  if (!Number.isInteger(staffId) || !Number.isInteger(serviceId)) {
    return res.status(400).json({ error: 'staffId and serviceId must be whole numbers' });
  }
  const validDate =
    typeof date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(new Date(`${date}T00:00:00Z`).getTime()) &&
    new Date(`${date}T00:00:00Z`).toISOString().startsWith(date);
  if (!validDate) {
    return res.status(400).json({ error: 'date must be a real date in YYYY-MM-DD format' });
  }

  try {
    const result = await getAvailableSlots(staffId, serviceId, date);
    if (!result) {
      return res.status(400).json({ error: 'This staff member does not offer that service' });
    }
    res.json({ date, timeZone: BUSINESS_TZ, ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  }
}