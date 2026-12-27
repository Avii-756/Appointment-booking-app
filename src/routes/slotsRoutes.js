import { Router } from 'express';
import { getSlots } from '../controllers/slotsController.js';
import { authenticate } from '../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, getSlots);

export default router;