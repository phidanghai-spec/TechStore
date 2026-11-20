import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { WarrantyController } from '../controllers/warranty.controller';
import { verifyToken } from '../middleware/auth.middleware';

const router = Router();

// Giới hạn tra cứu bảo hành: Tối đa 60 lần / phút từ 1 IP
const trackWarrantyLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Bạn đã tra cứu quá nhiều lần. Vui lòng thử lại sau ít phút.' }
});

// Public route for anyone to track warranty
router.get('/track', trackWarrantyLimiter, WarrantyController.trackWarranty);

// Authenticated route for customer to view their warranties
router.get('/my-warranties', verifyToken, WarrantyController.getMyWarranties);

export default router;
