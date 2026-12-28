import { Router } from 'express';
import {
  createAppointment,
  listAppointments,
  updateAppointment,
} from '../controllers/appointmentsController.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, listAppointments);
router.post('/', authenticate, authorize('customer'), createAppointment);
router.patch('/:id', authenticate, updateAppointment);

export default router;