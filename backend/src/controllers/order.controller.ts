import { Request, Response } from 'express';
import { Prisma, Rank } from '@prisma/client';
import { isRankEligible } from './coupon.controller';
import prisma from '../services/prisma.service';
import { MailService } from '../services/mail.service';
import { SocketService } from '../services/socket.service';
import { CacheService } from '../services/cache.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { getErrorMessage } from '../types/common';
import { normalizeAndSortOrderItems, OrderItemInput } from '../dsa/lock-order';

class OrderConflictError extends Error {
  public readonly status = 409;
  constructor(message: string) {
    super(message);
    this.name = 'OrderConflictError';
  }
}

interface OrderItemPrepared {
  productId: string;
  quantity: number;
  price: number;
  productName: string;
}

export class OrderController {
  /**
   * Đặt hàng mới
   */
  public static async createOrder(req: AuthenticatedRequest, res: Response) {
    const {
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      paymentMethod,
      items, // Array of { productId, quantity }
      couponCode
    } = req.body;

    const userId = req.user?.id;

    if (!customerName || !customerPhone || !customerEmail || !customerAddress || !paymentMethod || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Vui lòng cung cấp đầy đủ thông tin nhận hàng và sản phẩm.' });
    }

    try {
      let typedItems: OrderItemInput[];
      try {
        typedItems = normalizeAndSortOrderItems(items as OrderItemInput[]);
      } catch (validationErr: unknown) {
        return res.status(400).json({ message: getErrorMessage(validationErr).replace('INVALID_ITEM:', '').trim() });
      }
      // Fetch products to verify price & existence
      const productIds = typedItems.map((i) => i.productId);
      const dbProducts = await prisma.product.findMany({
        where: { id: { in: productIds } }
      });

      // Calculate total amount & fast pre-check stock (returns 409 Conflict if already exhausted)
      let totalAmount = 0;
      const orderItemsData: OrderItemPrepared[] = [];

      for (const item of typedItems) {
        const p = dbProducts.find((prod: typeof dbProducts[0]) => prod.id === item.productId);
        if (!p) {
          return res.status(400).json({ message: `Sản phẩm ID ${item.productId} không tồn tại.` });
        }
        if (p.stock < item.quantity) {
          return res.status(409).json({ message: `Sản phẩm "${p.name}" không đủ số lượng trong kho (chỉ còn ${p.stock}).` });
        }

        const itemPrice = p.salePrice || p.originalPrice;
        totalAmount += itemPrice * item.quantity;
        orderItemsData.push({
          productId: p.id,
          quantity: item.quantity,
          price: itemPrice,
          productName: p.name
        });
      }

      // Tier discount
      let discountAmount = 0;
      let currentUserRank = 'SILVER';

      if (userId) {
        const currentUser = await prisma.user.findUnique({
          where: { id: userId },
          select: { rank: true }
        });
        if (currentUser) {
          currentUserRank = currentUser.rank || 'SILVER';
          if (currentUser.rank === 'GOLD') {
            discountAmount = totalAmount * 0.02;
          } else if (currentUser.rank === 'PLATINUM') {
            discountAmount = totalAmount * 0.05;
          }
        }
      }

      let couponIdToUpdate: string | null = null;
      let couponMaxUsage = 0;

      if (couponCode) {
        const coupon = await prisma.coupon.findUnique({
          where: { code: couponCode }
        });

        if (!coupon) {
          return res.status(400).json({ message: 'Mã giảm giá không hợp lệ.' });
        }

        if (!coupon.isActive) {
          return res.status(400).json({ message: 'Mã giảm giá này hiện đang bị tạm dừng áp dụng.' });
        }

        if (new Date() > coupon.expiryDate) {
          return res.status(400).json({ message: 'Mã giảm giá đã hết hạn sử dụng.' });
        }

        if (coupon.usedCount >= coupon.maxUsage) {
          return res.status(400).json({ message: 'Mã giảm giá đã hết số lần sử dụng.' });
        }

        if (coupon.minOrderAmount > 0 && totalAmount < coupon.minOrderAmount) {
          const formattedMin = new Intl.NumberFormat('vi-VN').format(coupon.minOrderAmount);
          return res.status(400).json({ message: `Đơn hàng phải từ ${formattedMin}đ trở lên mới áp dụng được mã giảm giá này.` });
        }

        if (coupon.targetRank && coupon.targetRank !== 'ALL') {
          if (!isRankEligible(currentUserRank, coupon.targetRank)) {
            const rankText = coupon.targetRank === 'GOLD' ? 'Vàng' : coupon.targetRank === 'PLATINUM' ? 'Bạch Kim' : 'Bạc';
            return res.status(400).json({ message: `Mã giảm giá ${coupon.code} chỉ dành riêng cho thành viên hạng ${rankText} trở lên. Hạng của bạn là ${currentUserRank}.` });
          }
        }

        // Calculate coupon discount
        let couponDiscount = 0;
        if (coupon.discountType === 'PERCENTAGE') {
          couponDiscount = (totalAmount * coupon.discountValue) / 100;
        } else {
          couponDiscount = coupon.discountValue;
        }
        
        discountAmount += couponDiscount;
        couponIdToUpdate = coupon.id;
        couponMaxUsage = coupon.maxUsage;
      }

      // Cap discount amount to total amount
      if (discountAmount > totalAmount) {
        discountAmount = totalAmount;
      }

      const finalAmount = totalAmount - discountAmount;

      // 3. Process Transaction:
      // Acquire exclusive X-locks in canonical productId order BEFORE inserting OrderItem (prevents FK S-lock -> X-lock deadlock)
      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Step 3a: Atomic Conditional Stock Deduction (stock >= quantity)
        for (const item of orderItemsData) {
          const updated = await tx.product.updateMany({
            where: {
              id: item.productId,
              stock: { gte: item.quantity }
            },
            data: {
              stock: { decrement: item.quantity }
            }
          });

          if (updated.count === 0) {
            throw new OrderConflictError(
              `Sản phẩm "${item.productName}" đã hết hàng hoặc không đủ số lượng trong kho.`
            );
          }
        }

        // Step 3b: Atomic Coupon Usage Increment (usedCount < maxUsage)
        if (couponIdToUpdate) {
          const couponUpdated = await tx.coupon.updateMany({
            where: {
              id: couponIdToUpdate,
              isActive: true,
              usedCount: { lt: couponMaxUsage }
            },
            data: {
              usedCount: { increment: 1 }
            }
          });

          if (couponUpdated.count === 0) {
            throw new OrderConflictError('Mã giảm giá vừa hết lượt sử dụng.');
          }
        }

        // Step 3c: Create Order & OrderItems
        const order = await tx.order.create({
          data: {
            userId,
            customerName,
            customerPhone,
            customerEmail,
            customerAddress,
            paymentMethod,
            paymentStatus: 'PENDING',
            orderStatus: 'PENDING',
            totalAmount: finalAmount,
            discountAmount,
            items: {
              create: orderItemsData.map((item) => ({
                productId: item.productId,
                quantity: item.quantity,
                price: item.price
              }))
            }
          },
          include: {
            items: true
          }
        });

        // Step 3d: Record StockMovement EXPORT
        await tx.stockMovement.createMany({
          data: orderItemsData.map((item) => ({
            productId: item.productId,
            type: 'EXPORT',
            quantity: item.quantity,
            note: `Bán hàng - Đơn #${order.id.substring(0, 8).toUpperCase()}`,
            createdBy: null
          }))
        });

        // Process loyalty points for registered users
        if (userId) {
          // Rule: 100,000 VND spent = 1 point
          const pointsEarned = Math.floor(finalAmount / 100000);
          
          if (pointsEarned > 0) {
            const user = await tx.user.findUnique({
              where: { id: userId },
              select: { loyaltyPoints: true }
            });

            if (user) {
              const newPoints = user.loyaltyPoints + pointsEarned;
              let newRank = 'SILVER';
              
              if (newPoints >= 1000) {
                newRank = 'PLATINUM';
              } else if (newPoints >= 500) {
                newRank = 'GOLD';
              }

              await tx.user.update({
                where: { id: userId },
                data: {
                  loyaltyPoints: newPoints,
                  rank: newRank as Rank
                }
              });
            }
          }
        }

        return order;
      });

      // Invalidate cached product details & homepage after stock deduction (keep PrefixTrie intact)
      const touchedSlugs = dbProducts.map((p: typeof dbProducts[0]) => p.slug);
      CacheService.invalidateProduct({ slugs: touchedSlugs, invalidateTrie: false }).catch(() => { /* non-blocking */ });

      // 4. Send Confirmation Email ONLY for COD orders
      // For MOMO / VNPAY: Email will be sent in payment.controller.ts when payment status changes to PAID.
      if (paymentMethod === 'COD') {
        MailService.sendOrderConfirmationEmail(customerEmail, {
          id: result.id,
          customerName,
          customerPhone,
          customerAddress,
          totalAmount: finalAmount,
          discountAmount,
          paymentMethod,
          items: orderItemsData
        }).catch((err) => {
          console.error(`❌ [ORDER EMAIL] Gửi email thất bại cho đơn ${result.id}, email ${customerEmail}:`, err?.message || err);
        });
      }

      // 5. Create In-App Notification & Socket Event if user is logged in
      if (userId) {
        prisma.notification.create({
          data: {
            userId,
            title: '🛍️ Đặt hàng thành công!',
            message: `Đơn hàng #${result.id.substring(0, 8).toUpperCase()} trị giá ${new Intl.NumberFormat('vi-VN').format(finalAmount)}đ đã được tiếp nhận.`,
            link: '/account'
          }
        }).then((notif) => {
          const io = SocketService.getIO();
          if (io) {
            io.to(userId).emit('new_notification', { title: notif.title, message: notif.message });
          }
        }).catch((err) => console.error('Create order notification error:', err));
      }

      return res.status(201).json({
        message: 'Đặt hàng thành công.',
        orderId: result.id,
        order: result
      });

    } catch (error: unknown) {
      if (error instanceof OrderConflictError) {
        return res.status(409).json({ message: error.message });
      }
      console.error('Create order error:', error);
      const errorMsg = getErrorMessage(error);
      return res.status(500).json({ 
        message: errorMsg || 'Đã xảy ra lỗi hệ thống khi xử lý đặt hàng.' 
      });
    }
  }

  /**
   * Theo dõi đơn hàng bằng mã đơn hoặc số điện thoại
   */
  public static async trackOrder(req: Request, res: Response) {
    const { query } = req.query; // orderId or phone

    if (!query) {
      return res.status(400).json({ message: 'Vui lòng cung cấp mã đơn hàng hoặc số điện thoại theo dõi.' });
    }

    try {
      const orders = await prisma.order.findMany({
        where: {
          OR: [
            { id: query as string },
            { customerPhone: query as string }
          ]
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  name: true,
                  imageUrl: true
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      return res.status(200).json(orders);
    } catch (error) {
      console.error('Track order error:', error);
      return res.status(500).json({ message: 'Lỗi máy chủ khi tra cứu đơn hàng.' });
    }
  }

  /**
   * Lấy lịch sử mua hàng của người dùng hiện tại
   */
  public static async getMyOrders(req: AuthenticatedRequest, res: Response) {
    const userId = req.user?.id;
    const { startDate, endDate } = req.query;

    try {
      const where: Prisma.OrderWhereInput = { userId };

      if (startDate || endDate) {
        where.createdAt = {};
        if (startDate) where.createdAt.gte = new Date(startDate as string);
        if (endDate) where.createdAt.lte = new Date(endDate as string);
      }

      const orders = await prisma.order.findMany({
        where,
        include: {
          items: {
            include: {
              product: {
                select: {
                  name: true,
                  imageUrl: true,
                  slug: true
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      return res.status(200).json(orders);
    } catch (error) {
      console.error('Get my orders error:', error);
      return res.status(500).json({ message: 'Không thể tải lịch sử đơn hàng.' });
    }
  }

  /**
   * Hủy đơn hàng
   */
  public static async cancelOrder(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    const userId = req.user?.id;
    const { reason } = req.body; // Lý do hủy đơn (tuỳ chọn)

    try {
      const order = await prisma.order.findUnique({
        where: { id },
        include: { items: true }
      });

      if (!order) {
        return res.status(404).json({ message: 'Không tìm thấy đơn hàng.' });
      }

      // Check owner permission
      if (order.userId !== userId && req.user?.role !== 'ADMIN') {
        return res.status(403).json({ message: 'Bạn không có quyền hủy đơn hàng này.' });
      }

      // Only allow cancellation if order is PENDING
      if (order.orderStatus !== 'PENDING') {
        return res.status(400).json({ message: 'Chỉ có thể hủy đơn hàng khi trạng thái đang là Chờ duyệt.' });
      }

      // Process Cancellation in Transaction
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        // Update Order Status
        await tx.order.update({
          where: { id },
          data: {
            orderStatus: 'CANCELLED',
            paymentStatus: order.paymentStatus === 'PAID' && order.paymentMethod !== 'COD' ? 'PENDING' : order.paymentStatus,
            cancelReason: reason || null,
            cancelledBy: 'CUSTOMER',
            cancelledAt: new Date()
          }
        });

        // Revert product stock
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stock: {
                increment: item.quantity
              }
            }
          });
        }

        // Revert loyalty points if registered
        if (order.userId) {
          const pointsEarned = Math.floor(order.totalAmount / 100000);
          if (pointsEarned > 0) {
            const user = await tx.user.findUnique({
              where: { id: order.userId },
              select: { loyaltyPoints: true }
            });

            if (user) {
              const newPoints = Math.max(0, user.loyaltyPoints - pointsEarned);
              let newRank = 'SILVER';
              
              if (newPoints >= 1000) {
                newRank = 'PLATINUM';
              } else if (newPoints >= 500) {
                newRank = 'GOLD';
              }

              await tx.user.update({
                where: { id: order.userId },
                data: {
                  loyaltyPoints: newPoints,
                  rank: newRank as Rank
                }
              });
            }
          }
        }
      });

      return res.status(200).json({ message: 'Hủy đơn hàng thành công và đã hoàn lại số lượng tồn kho.' });

    } catch (error) {
      console.error('Cancel order error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi hủy đơn hàng.' });
    }
  }
}
