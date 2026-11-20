import { Response } from 'express';
import prisma from '../services/prisma.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';

export class NotificationController {
  // GET /api/notifications — lấy thông báo của tôi (mới nhất trước), kèm số chưa đọc
  public static async getMyNotifications(req: AuthenticatedRequest, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
    }
    try {
      const notifications = await prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 30,
      });
      const unreadCount = await prisma.notification.count({ where: { userId, isRead: false } });
      return res.json({ notifications, unreadCount });
    } catch (error) {
      console.error('getMyNotifications error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống.' });
    }
  }

  // PUT /api/notifications/:id/read — đánh dấu 1 thông báo đã đọc
  public static async markAsRead(req: AuthenticatedRequest, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
    }
    const { id } = req.params;
    try {
      await prisma.notification.updateMany({
        where: { id, userId },
        data: { isRead: true },
      });
      return res.json({ message: 'Đã đánh dấu đã đọc.' });
    } catch (error) {
      return res.status(500).json({ message: 'Lỗi hệ thống.' });
    }
  }

  // PUT /api/notifications/read-all — đánh dấu tất cả đã đọc
  public static async markAllAsRead(req: AuthenticatedRequest, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ message: 'Vui lòng đăng nhập.' });
    }
    try {
      await prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
      return res.json({ message: 'Đã đánh dấu tất cả đã đọc.' });
    } catch (error) {
      return res.status(500).json({ message: 'Lỗi hệ thống.' });
    }
  }
}
