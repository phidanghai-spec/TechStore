import { Request, Response } from 'express';
import { OrderStatus, Prisma } from '@prisma/client';
import prisma from '../services/prisma.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { getErrorMessage } from '../types/common';

function buildDateRangeFilter(startDate: unknown, endDate: unknown): Prisma.DateTimeFilter | undefined {
  const filter: Prisma.DateTimeFilter = {};
  if (startDate && typeof startDate === 'string' && startDate.trim() !== '') {
    const d = new Date(startDate);
    if (!isNaN(d.getTime())) filter.gte = d;
  }
  if (endDate && typeof endDate === 'string' && endDate.trim() !== '') {
    const d = new Date(endDate);
    if (!isNaN(d.getTime())) filter.lte = d;
  }
  return Object.keys(filter).length > 0 ? filter : undefined;
}

export class AdminOrderController {
  public static async getAllOrders(req: Request, res: Response) {
    const { status, startDate, endDate } = req.query;

    try {
      const where: Prisma.OrderWhereInput = {};
      if (status && typeof status === 'string' && status.trim() !== '') {
        where.orderStatus = status as OrderStatus;
      }
      const createdAt = buildDateRangeFilter(startDate, endDate);
      if (createdAt) where.createdAt = createdAt;

      const orders = await prisma.order.findMany({
        where,
        include: {
          user: { select: { fullName: true, email: true } },
          items: { include: { product: { select: { name: true, imageUrl: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });

      return res.status(200).json(orders);
    } catch (error: unknown) {
      console.error('Get all orders admin error:', error);
      return res.status(500).json({ message: getErrorMessage(error) || 'Không thể tải danh sách đơn hàng.' });
    }
  }

  public static async updateOrderStatus(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    const { orderStatus, deliveryStaff, paymentStatus, cancelReason } = req.body;

    try {
      const order = await prisma.order.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!order) {
        return res.status(404).json({ message: 'Không tìm thấy đơn hàng.' });
      }

      const updateData: Prisma.OrderUpdateInput = {};
      if (orderStatus) updateData.orderStatus = orderStatus;
      if (deliveryStaff !== undefined) updateData.deliveryStaff = deliveryStaff;
      if (paymentStatus) updateData.paymentStatus = paymentStatus;
      if (orderStatus === 'DELIVERED') {
        updateData.paymentStatus = 'PAID';
      }

      if (orderStatus === 'CANCELLED' && order.orderStatus !== 'CANCELLED') {
        const adminUser = req.user;
        await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          await tx.order.update({
            where: { id },
            data: {
              ...updateData,
              cancelReason: cancelReason || null,
              cancelledBy: adminUser?.id || 'ADMIN',
              cancelledAt: new Date(),
            },
          });

          for (const item of order.items) {
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        });

        return res.status(200).json({ message: 'Đã hủy đơn hàng và hoàn trả lại số lượng tồn kho sản phẩm.' });
      }

      const updatedOrder = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const ord = await tx.order.update({
          where: { id },
          data: updateData,
        });

        if (orderStatus === 'DELIVERED' && order.orderStatus !== 'DELIVERED') {
          for (const item of order.items) {
            const warrantyCode = `BH-${order.id.substring(0, 8).toUpperCase()}-${item.productId.substring(0, 4).toUpperCase()}`;
            const existingWarranty = await tx.warranty.findUnique({ where: { warrantyCode } });

            if (!existingWarranty) {
              const startDate = new Date();
              const endDate = new Date();
              endDate.setMonth(startDate.getMonth() + 12);

              await tx.warranty.create({
                data: {
                  orderId: order.id,
                  productId: item.productId,
                  userId: order.userId,
                  customerName: order.customerName,
                  customerPhone: order.customerPhone,
                  warrantyCode,
                  durationMonths: 12,
                  startDate,
                  endDate,
                  status: 'ACTIVE',
                  notes: 'Kích hoạt bảo hành tự động sau khi giao hàng thành công.',
                },
              });
            }
          }
        }

        return ord;
      });

      return res.status(200).json({ message: 'Cập nhật trạng thái đơn hàng thành công.', order: updatedOrder });
    } catch (error) {
      console.error('Update order status error:', error);
      return res.status(500).json({ message: 'Không thể cập nhật trạng thái đơn hàng.' });
    }
  }

  public static async getStatistics(req: Request, res: Response) {
    const { startDate, endDate } = req.query;

    try {
      const createdAt = buildDateRangeFilter(startDate, endDate);
      const dateFilter: Prisma.OrderWhereInput = {
        orderStatus: 'DELIVERED',
        ...(createdAt ? { createdAt } : {}),
      };

      const deliveredOrders = await prisma.order.findMany({ where: dateFilter });
      const totalRevenue = deliveredOrders.reduce((sum, order) => sum + order.totalAmount, 0);
      const codRevenue = deliveredOrders
        .filter((o) => o.paymentMethod === 'COD')
        .reduce((sum, order) => sum + order.totalAmount, 0);
      const onlineRevenue = totalRevenue - codRevenue;

      const allOrdersFilter: Prisma.OrderWhereInput = createdAt ? { createdAt } : {};
      const statusCounts = await prisma.order.groupBy({
        by: ['orderStatus'],
        where: allOrdersFilter,
        _count: { id: true },
      });

      const dailyRevenue = await prisma.order.findMany({
        where: dateFilter,
        select: { createdAt: true, totalAmount: true },
      });

      const dailyRevenueMap: Record<string, number> = {};
      for (const order of dailyRevenue) {
        const dateStr = order.createdAt.toISOString().split('T')[0];
        dailyRevenueMap[dateStr] = (dailyRevenueMap[dateStr] || 0) + order.totalAmount;
      }

      const chartData = Object.keys(dailyRevenueMap)
        .map((date) => ({ date, revenue: dailyRevenueMap[date] }))
        .sort((a, b) => a.date.localeCompare(b.date));

      return res.status(200).json({
        totalRevenue,
        paymentSplit: { cod: codRevenue, online: onlineRevenue },
        statusCounts: statusCounts.reduce((acc: Record<string, number>, curr) => {
          acc[curr.orderStatus] = curr._count.id;
          return acc;
        }, {}),
        chartData,
      });
    } catch (error: unknown) {
      console.error('Get statistics error:', error);
      return res.status(500).json({ message: getErrorMessage(error) || 'Lỗi hệ thống khi tải báo cáo thống kê.' });
    }
  }
}
