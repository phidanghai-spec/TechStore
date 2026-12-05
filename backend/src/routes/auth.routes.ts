import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { FacebookAuthController } from '../controllers/auth.facebook.controller';
import { verifyToken } from '../middleware/auth.middleware';
import { createRedisSlidingWindowLimiter } from '../middleware/redis-rate-limit.middleware';

const router = Router();

// Distributed Sliding Window Rate Limiter (Redis ZSET Lua): tối đa 5 requests / 15 phút / IP
const loginLimiter = createRedisSlidingWindowLimiter({
  scope: 'auth-login',
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 5),
  message: 'Đăng nhập thất bại quá nhiều lần. Vui lòng thử lại sau 15 phút.',
});

router.post('/register', AuthController.register);
router.post('/login', loginLimiter, AuthController.login);
router.post('/change-password', verifyToken, AuthController.changePassword);
router.post('/forgot-password', AuthController.forgotPassword);
router.post('/reset-password', AuthController.resetPassword);
router.put('/profile', verifyToken, AuthController.updateProfile);
router.post('/test-email', AuthController.testEmail);

// Facebook OAuth
router.get('/facebook', FacebookAuthController.loginRedirect);
router.get('/facebook/callback', FacebookAuthController.callback);

export default router;
