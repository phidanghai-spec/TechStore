import { Request, Response } from 'express';
import { Rank } from '@prisma/client';
import prisma from '../services/prisma.service';
import { SocketService } from '../services/socket.service';
import { isPrismaKnownError } from '../types/common';

export class AdminCouponController {
  public static async createCoupon(req: Request, res: Response) {
    const { code, discountType, discountValue, minOrderAmount, targetRank, maxUsage, expiryDate, isActive } = req.body;

    if (!code || !discountType || discountValue === undefined || !expiryDate) {
      return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ thông tin mã giảm giá.' });
    }

    try {
      const coupon = await prisma.coupon.create({
        data: {
          code: code.toUpperCase(),
          discountType,
          discountValue: parseFloat(discountValue),
          minOrderAmount: minOrderAmount ? parseFloat(minOrderAmount) : 0,
          targetRank: targetRank || 'ALL',
          maxUsage: parseInt(maxUsage || 1),
          expiryDate: new Date(expiryDate),
          isActive: isActive !== undefined ? Boolean(isActive) : true,
        },
      });

      const targetUsers = await prisma.user.findMany({
        where: {
          role: 'CUSTOMER',
          ...(coupon.targetRank !== 'ALL' ? { rank: coupon.targetRank as Rank } : {}),
        },
        select: { id: true },
      });

      if (targetUsers.length > 0) {
        const title =
          coupon.targetRank === 'ALL'
            ? '🎁 Mã giảm giá mới dành cho bạn!'
            : `🎁 Ưu đãi riêng dành cho khách hàng hạng ${coupon.targetRank}!`;
        const message = `Sử dụng mã "${coupon.code}" để được giảm ${
          coupon.discountType === 'PERCENTAGE'
            ? coupon.discountValue + '%'
            : coupon.discountValue.toLocaleString('vi-VN') + 'đ'
        } cho đơn hàng tiếp theo.`;

        await prisma.notification.createMany({
          data: targetUsers.map((u: { id: string }) => ({
            userId: u.id,
            title,
            message,
            link: '/cart',
          })),
        });

        const io = SocketService.getIO();
        if (io) {
          targetUsers.forEach((u: { id: string }) => {
            io.to(u.id).emit('new_notification', { title, message });
          });
        }
      }

      return res.status(201).json({ message: 'Tạo mã giảm giá thành công.', coupon });
    } catch (error: unknown) {
      console.error('Create coupon error:', error);
      if (isPrismaKnownError(error, 'P2002')) {
        return res.status(400).json({ message: 'Mã giảm giá này đã tồn tại.' });
      }
      return res.status(500).json({ message: 'Lỗi hệ thống khi tạo mã giảm giá.' });
    }
  }

  public static async getAllCoupons(req: Request, res: Response) {
    try {
      const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
      return res.status(200).json(coupons);
    } catch {
      return res.status(500).json({ message: 'Không thể lấy danh sách mã giảm giá.' });
    }
  }

  public static async deleteCoupon(req: Request, res: Response) {
    const { id } = req.params;
    try {
      await prisma.coupon.delete({ where: { id } });
      return res.status(200).json({ message: 'Xóa mã giảm giá thành công.' });
    } catch {
      return res.status(500).json({ message: 'Không thể xóa mã giảm giá.' });
    }
  }

  public static async updateCoupon(req: Request, res: Response) {
    const { id } = req.params;
    const { code, discountType, discountValue, minOrderAmount, targetRank, maxUsage, expiryDate, isActive } = req.body;

    if (!code || !discountType || discountValue === undefined || !expiryDate) {
      return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ thông tin mã giảm giá.' });
    }

    try {
      const coupon = await prisma.coupon.update({
        where: { id },
        data: {
          code: code.toUpperCase(),
          discountType,
          discountValue: parseFloat(discountValue),
          minOrderAmount: minOrderAmount !== undefined ? parseFloat(minOrderAmount) : 0,
          targetRank: targetRank || 'ALL',
          maxUsage: parseInt(maxUsage || 1),
          expiryDate: new Date(expiryDate),
          isActive: isActive !== undefined ? Boolean(isActive) : true,
        },
      });
      return res.status(200).json({ message: 'Cập nhật mã giảm giá thành công.', coupon });
    } catch (error: unknown) {
      console.error('Update coupon error:', error);
      if (isPrismaKnownError(error, 'P2002')) {
        return res.status(400).json({ message: 'Mã giảm giá này đã tồn tại.' });
      }
      return res.status(500).json({ message: 'Lỗi hệ thống khi cập nhật mã giảm giá.' });
    }
  }

  public static async toggleCoupon(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const existing = await prisma.coupon.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ message: 'Không tìm thấy mã giảm giá.' });

      const coupon = await prisma.coupon.update({
        where: { id },
        data: { isActive: !existing.isActive },
      });
      return res.status(200).json({ message: `Đã ${coupon.isActive ? 'kích hoạt' : 'tạm dừng'} mã giảm giá ${coupon.code}.`, coupon });
    } catch {
      return res.status(500).json({ message: 'Không thể thay đổi trạng thái mã giảm giá.' });
    }
  }
}
