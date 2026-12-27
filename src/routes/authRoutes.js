import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
} from '../controllers/authController.js';
import { authenticate, authorize } from '../middlewares/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.get('/admin-check', authenticate, authorize('admin'), (req, res) =>
  res.json({ ok: true, message: 'Welcome, admin' }),
);

export default router;
