import { Router } from 'express';
import { register, login, getMe, listDemoUsers } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

const router = Router();
const authLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 50,
  message: 'Too many authentication attempts. Please wait a minute.',
});

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.get('/me', requireAuth, getMe);
router.get('/demo-users', listDemoUsers);

export default router;
