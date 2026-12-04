import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { OrderController } from '../controllers/order.controller';
import { verifyToken, verifyTokenOptional } from '../middleware/auth.middleware';
import { createIdempotencyMiddleware } from '../middleware/idempotency.middleware';

const router = Router();
const orderIdempotency = createIdempotencyMiddleware('order-create');

// Giới hạn tạo đơn hàng: Tối đa 20 đơn / 15 phút từ 1 IP để phòng chống bot spam
const createOrderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Bạn đã thực hiện quá nhiều yêu cầu đặt hàng. Vui lòng thử lại sau 15 phút.' }
});

// Giới hạn tra cứu đơn hàng: Tối đa 60 lần / phút để chống quét vét dữ liệu
const trackOrderLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Bạn đã tra cứu quá nhanh. Vui lòng thử lại sau ít phút.' }
});

router.post('/', createOrderLimiter, verifyTokenOptional, orderIdempotency, OrderController.createOrder);
router.post('/checkout', createOrderLimiter, verifyTokenOptional, orderIdempotency, OrderController.createOrder);
router.get('/track', trackOrderLimiter, OrderController.trackOrder);
router.get('/my-orders', verifyToken, OrderController.getMyOrders);
router.put('/cancel/:id', verifyToken, OrderController.cancelOrder);

export default router;
