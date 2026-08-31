import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthController } from '../controllers/auth.controller';
import { FacebookAuthController } from '../controllers/auth.facebook.controller';
import { verifyToken } from '../middleware/auth.middleware';

const router = Router();

// Rate limiter chống brute-force cho route login: tối đa 5 requests / 15 phút / IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 5,
  message: { message: 'Đăng nhập thất bại quá nhiều lần. Vui lòng thử lại sau 15 phút.' },
  standardHeaders: true,
  legacyHeaders: false,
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
