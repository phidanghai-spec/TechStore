import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AiController } from '../controllers/ai.controller';

const router = Router();

// Rate limiter cho AI Chat: tối đa 10 requests / 1 phút / IP
const aiChatLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 phút
  max: 10,
  message: { message: 'Bạn đã gửi quá nhiều yêu cầu đến AI Chatbot. Vui lòng thử lại sau 1 phút.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// RAG Chatbot endpoint - public (không cần đăng nhập để dùng AI chat, có rate limit)
router.post('/chat', aiChatLimiter, AiController.chat);

// Debug endpoint - lấy context sản phẩm
router.get('/products-context', AiController.getProductsContext);

export default router;

