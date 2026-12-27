import { Router } from 'express';
import {
  listServices,
  createService,
  updateService,
} from '../controllers/servicesController.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();

router.get('/', authenticate, listServices);
router.post('/', authenticate, authorize('admin'), createService);
router.patch('/:id', authenticate, authorize('admin'), updateService);

export default router;
