import express from 'express';
import http from 'http';
import os from 'os';
import cors from 'cors';
import dotenv from 'dotenv';
import compression from 'compression';
import { SocketService } from './services/socket.service';
import { CacheService } from './services/cache.service';
import prisma from './services/prisma.service';
import { logger } from './utils/logger';
import { HttpError } from './types/common';

// Load environment variables
dotenv.config();

// Kiểm tra các biến môi trường bắt buộc
if (!process.env.JWT_SECRET) {
  console.error('❌ [CONFIG ERROR] Thiếu biến môi trường JWT_SECRET. Vui lòng cấu hình JWT_SECRET trong file .env hoặc trên Render Dashboard trước khi khởi động server.');
  process.exit(1);
}

// Global process error safety handlers to prevent process crashes on unhandled errors
process.on('unhandledRejection', (reason) => {
  console.error('⚠️ [UNHANDLED REJECTION]', reason);
});
process.on('uncaughtException', (err) => {
  console.error('⚠️ [UNCAUGHT EXCEPTION]', err);
});

const app = express();
app.set('trust proxy', 2);
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;
const INSTANCE_ID = process.env.INSTANCE_ID || os.hostname();
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

const allowedOrigins = [
  'http://localhost:3000',
  process.env.FRONTEND_URL
].filter(Boolean) as string[];

// Middlewares
app.use((req, res, next) => {
  res.setHeader('X-Backend-Instance', INSTANCE_ID);
  next();
});
app.use(compression());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static uploaded files (sharp optimized images)
app.use('/uploads', express.static('uploads'));

// Initialize Socket.io & Cross-Node Cache Invalidation Pub/Sub
SocketService.init(server, FRONTEND_URL);
CacheService.initInvalidationSubscriber();

// Base route
app.get('/', (req, res) => {
  res.json({ message: 'Chào mừng bạn đến với API của TechStore!' });
});

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', instanceId: INSTANCE_ID, timestamp: new Date().toISOString() });
});

// Auto cleanup stale "(Hết hàng)" from product names when stock > 0 (run only on primary node)
if (INSTANCE_ID !== 'backend-2') (async () => {
  try {
    const products = await prisma.product.findMany({
      where: {
        name: { contains: '(Hết hàng)' }
      }
    });
    for (const p of products) {
      if (p.stock > 0) {
        const cleanName = p.name.replace(/\s*\(Hết hàng\)/gi, '').trim();
        const slug = cleanName.toLowerCase()
          .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-');
        await prisma.product.update({
          where: { id: p.id },
          data: {
            name: cleanName,
            slug,
            status: String(p.status) === 'OUT_OF_STOCK' ? 'NORMAL' : p.status
          }
        });
        logger.info(`[Auto-Clean] Cleaned product name: ${p.name} -> ${cleanName}`);
      }
    }
  } catch (err) {
    console.error('[Auto-Clean] Error cleaning product names:', err);
  }
})();

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', instanceId: INSTANCE_ID, timestamp: new Date().toISOString() });
});

// Import and Register Routes
import authRoutes from './routes/auth.routes';
import productRoutes from './routes/product.routes';
import orderRoutes from './routes/order.routes';
import couponRoutes from './routes/coupon.routes';
import notificationRoutes from './routes/notification.routes';
import reviewRoutes from './routes/review.routes';
import qnaRoutes from './routes/qna.routes';
import chatRoutes from './routes/chat.routes';
import adminRoutes from './routes/admin.routes';
import warrantyRoutes from './routes/warranty.routes';
import paymentRoutes from './routes/payment.routes';
import aiRoutes from './routes/ai.routes';

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/qnas', qnaRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/warranties', warrantyRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/ai', aiRoutes);

// Error Handling Middleware
app.use((err: HttpError, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Đã xảy ra lỗi hệ thống nghiêm trọng',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// Start Server
server.listen(Number(PORT), '0.0.0.0', () => {
  logger.info(`Server is running on port ${PORT}`);

  // ⚠️ Cảnh báo cấu hình email
  const emailUser = process.env.EMAIL_USER || process.env.SMTP_USER;
  const emailPass = process.env.EMAIL_PASS || process.env.SMTP_PASS;
  if (!emailUser || !emailPass) {
    logger.warn('⚠️  [EMAIL] EMAIL_USER/EMAIL_PASS chưa được cấu hình — email xác nhận đơn hàng sẽ KHÔNG gửi được.');
    logger.warn('⚠️  [EMAIL] Vào Render Dashboard > Environment, thêm EMAIL_USER và EMAIL_PASS (Gmail App Password).');
  } else {
    logger.info(`✅ [EMAIL] Cấu hình email OK — gửi từ: ${emailUser}`);
  }
});

// Self-ping để tránh Render sleep (free tier cold start)
if (process.env.NODE_ENV === 'production') {
  const RENDER_URL = process.env.RENDER_URL || 'https://techstore-backend-l1zs.onrender.com';
  setInterval(() => {
    fetch(`${RENDER_URL}/api/health`)
      .then(() => logger.debug('Self-ping OK:', new Date().toISOString()))
      .catch((err: Error) => logger.warn('Self-ping failed:', err.message));
  }, 14 * 60 * 1000); // Ping mỗi 14 phút
  logger.info('Self-ping enabled for Render keep-alive');
}

