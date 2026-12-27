import { Router } from 'express';
import { createAppointment, listAppointments } from '../controllers/appointmentsController.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, listAppointments);
router.post('/', authenticate, authorize('customer'), createAppointment);

export default router;