import { Router } from 'express';
import {
  createStaff,
  listStaff,
  getHours,
  setHours,
  addTimeOff,
} from '../controllers/staffController.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, listStaff);
router.post('/', authenticate, authorize('admin'), createStaff);
router.get('/:id/hours', authenticate, getHours);
router.put('/:id/hours', authenticate, authorize('staff', 'admin'), setHours);
router.post(
  '/:id/time-off',
  authenticate,
  authorize('staff', 'admin'),
  addTimeOff,
);

export default router;
