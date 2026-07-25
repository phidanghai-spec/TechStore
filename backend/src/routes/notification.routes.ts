import { Router } from 'express';
import { NotificationController } from '../controllers/notification.controller';
import { verifyToken } from '../middleware/auth.middleware';

const router = Router();

router.get('/', verifyToken, NotificationController.getMyNotifications);
router.put('/:id/read', verifyToken, NotificationController.markAsRead);
router.put('/read-all', verifyToken, NotificationController.markAllAsRead);

export default router;
