import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { MomoService } from '../services/momo.service';
import { VnpayService } from '../services/vnpay.service';
import prisma from '../services/prisma.service';
import { MailService } from '../services/mail.service';
import { SocketService } from '../services/socket.service';
import { logger } from '../utils/logger';
import { getErrorMessage } from '../types/common';

interface OrderEmailItem {
  quantity: number;
  price: number;
  product?: { name: string } | null;
}

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

function getFrontendUrl(req: Request): string {
  let frontendUrl = process.env.FRONTEND_URL || '';

  // Hàm kiểm tra các domain không hợp lệ (domain tạm cũ đã bị xóa hoặc domain cổng thanh toán)
  const isInvalidDomain = (url: string) =>
    !url ||
    url.includes('techstore-temp.vercel.app') ||
    url.includes('vnpayment.vn') ||
    url.includes('momo.vn');

  if (isInvalidDomain(frontendUrl)) {
    const referer = req.headers.referer || req.headers.origin;
    if (referer && !isInvalidDomain(referer as string)) {
      try {
        const parsed = new URL(referer as string);
        frontendUrl = `${parsed.protocol}//${parsed.host}`;
      } catch {
        frontendUrl = 'https://frontend-ruby-phi-14.vercel.app';
      }
    } else {
      frontendUrl = 'https://frontend-ruby-phi-14.vercel.app';
    }
  }

  return frontendUrl.replace(/\/$/, '');
}

async function processMomoPaymentResult(realOrderId: string, resultCode: number) {
  const order = await prisma.order.findUnique({
    where: { id: realOrderId },
    include: { items: { include: { product: true } } }
  });

  if (!order) {
    return { success: false, message: 'Đơn hàng không tồn tại.' };
  }

  if (resultCode === 0) {
    // Giao dịch thành công — Atomic transition PENDING -> PAID để chống gửi email/notification đúp
    const transitioned = await prisma.order.updateMany({
      where: { id: realOrderId, paymentStatus: { not: 'PAID' } },
      data: { paymentStatus: 'PAID' }
    });
    if (transitioned.count > 0) {

      // Gửi email xác nhận thanh toán
      if (order.customerEmail) {
        await MailService.sendOrderConfirmationEmail(order.customerEmail, {
          id: order.id,
          customerName: order.customerName,
          customerPhone: order.customerPhone,
          customerAddress: order.customerAddress,
          totalAmount: order.totalAmount,
          discountAmount: order.discountAmount,
          paymentMethod: order.paymentMethod,
          items: (order.items || []).map((item: OrderEmailItem) => ({
            productName: item.product?.name || 'Sản phẩm',
            quantity: item.quantity,
            price: item.price
          }))
        }).catch((err) => {
          console.error(`❌ [MOMO EMAIL ERROR] Gửi email thất bại cho đơn #${order.id}:`, err?.message || err);
        });
        // Tạo thông báo In-App & Bắn Socket
        if (order.userId) {
          prisma.notification.create({
            data: {
              userId: order.userId,
              title: '💳 Thanh toán MoMo thành công!',
              message: `Đơn hàng #${order.id.substring(0, 8).toUpperCase()} đã thanh toán thành công qua ví MoMo.`,
              link: '/account'
            }
          }).then((notif) => {
            const io = SocketService.getIO();
            if (io) {
              io.to(order.userId!).emit('new_notification', { title: notif.title, message: notif.message });
            }
          }).catch((err) => console.error('Payment notification error:', err));
        }

        logger.info(`MoMo: Order ${realOrderId} marked as PAID.`);
      }
    }
  } else {
    // Giao dịch thất bại / người dùng hủy ➔ Đánh dấu FAILED và hoàn stock nếu cần
    if (order.paymentStatus === 'PENDING') {
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.order.update({
          where: { id: realOrderId },
          data: { paymentStatus: 'FAILED', orderStatus: 'CANCELLED' }
        });

        // Hoàn lại tồn kho
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } }
          });
        }
      });
      logger.info(`MoMo: Order ${realOrderId} marked as FAILED, stock restored.`);
    }
  }

  return { success: true, order };
}

async function processVnpayPaymentResult(orderId: string, responseCode: string, amount: number) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { product: true } } }
  });

  if (!order) {
    console.error(`VNPAY: Không tìm thấy đơn hàng #${orderId}`);
    return { rspCode: '01', message: 'Order not found' };
  }

  if (amount > 0 && Math.abs(order.totalAmount - amount) > 1) {
    console.error(`VNPAY: Sai lệch số tiền đơn #${order.id} (DB: ${order.totalAmount}, VNPAY: ${amount})`);
    return { rspCode: '04', message: 'Amount invalid' };
  }

  if (order.paymentStatus === 'PAID') {
    return { rspCode: '02', message: 'Order already confirmed' };
  }

  if (responseCode === '00') {
    // Thanh toán thành công — Atomic transition để chống IPN race condition
    const transitioned = await prisma.order.updateMany({
      where: { id: order.id, paymentStatus: { not: 'PAID' } },
      data: { paymentStatus: 'PAID' }
    });
    if (transitioned.count === 0) {
      return { rspCode: '02', message: 'Order already confirmed' };
    }

    // Gửi email xác nhận đơn hàng
    if (order.customerEmail) {
      await MailService.sendOrderConfirmationEmail(order.customerEmail, {
        id: order.id,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerAddress: order.customerAddress,
        totalAmount: order.totalAmount,
        discountAmount: order.discountAmount,
        paymentMethod: order.paymentMethod,
        items: (order.items || []).map((item: OrderEmailItem) => ({
          productName: item.product?.name || 'Sản phẩm',
          quantity: item.quantity,
          price: item.price
        }))
      }).catch((err) => {
        console.error(`❌ [VNPAY EMAIL ERROR] Gửi email thất bại cho đơn #${order.id}:`, err?.message || err);
      });
      // Tạo thông báo In-App & Bắn Socket
      if (order.userId) {
        prisma.notification.create({
          data: {
            userId: order.userId,
            title: '💳 Thanh toán VNPay thành công!',
            message: `Đơn hàng #${order.id.substring(0, 8).toUpperCase()} đã thanh toán thành công qua VNPay.`,
            link: '/account'
          }
        }).then((notif) => {
          const io = SocketService.getIO();
          if (io) {
            io.to(order.userId!).emit('new_notification', { title: notif.title, message: notif.message });
          }
        }).catch((err) => console.error('Payment notification error:', err));
      }

      logger.info(`VNPAY: Đơn hàng #${order.id} cập nhật thành công (PAID).`);
    }
  } else {
    // Giao dịch không thành công ➔ Cập nhật FAILED + Hoàn tồn kho nếu đơn còn PENDING
    if (order.paymentStatus === 'PENDING') {
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        await tx.order.update({
          where: { id: order.id },
          data: { paymentStatus: 'FAILED', orderStatus: 'CANCELLED' }
        });

        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } }
          });
        }
      });
      logger.info(`VNPAY: Đơn hàng #${order.id} thanh toán thất bại (Mã: ${responseCode}), đã hoàn lại kho.`);
    }
  }

  return { rspCode: '00', message: 'Confirm Success', order };
}

export class PaymentController {
  /**
   * Tạo URL thanh toán MoMo và redirect
   * POST /api/payments/momo/create
   * Body: { orderId, amount, orderInfo }
   */
  public static async createMomoPayment(req: Request, res: Response) {
    const { orderId, amount, orderInfo } = req.body;

    if (!orderId || !amount) {
      return res.status(400).json({ message: 'Vui lòng cung cấp mã đơn hàng và số tiền.' });
    }

    try {
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) {
        return res.status(404).json({ message: 'Không tìm thấy đơn hàng.' });
      }

      const redirectUrl = `${getFrontendUrl(req)}/checkout/result`;

      // Check MoMo Mock Mode
      if (process.env.MOMO_MODE === 'mock') {
        const baseUrl = getFrontendUrl(req);
        const mockPayUrl = `${baseUrl}/checkout/momo-mock?orderId=${orderId}&amount=${Math.round(amount)}&redirectUrl=${encodeURIComponent(redirectUrl)}`;
        logger.debug(`[MoMo] MOMO_MODE=mock active. Returning mock URL: ${mockPayUrl}`);
        return res.status(200).json({
          success: true,
          payUrl: mockPayUrl,
          requestId: `MOCK-${orderId}-${Date.now()}`
        });
      }

      const info = orderInfo || `TechStore - Thanh toán đơn hàng #${orderId.substring(0, 8).toUpperCase()}`;

      const result = await MomoService.createPaymentUrl(
        orderId,
        Math.round(amount),
        info,
        redirectUrl
      );

      if (result.success) {
        return res.status(200).json({
          success: true,
          payUrl: result.payUrl,
          qrCodeUrl: result.qrCodeUrl,
          requestId: result.requestId,
        });
      } else {
        return res.status(400).json({
          success: false,
          message: result.message || 'Không thể kết nối đến cổng thanh toán MoMo.',
        });
      }
    } catch (error: unknown) {
      console.error('Create MoMo payment error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi tạo thanh toán MoMo.' });
    }
  }

  /**
   * MoMo IPN Callback — MoMo gọi về để xác nhận thanh toán
   * POST /api/payments/momo/ipn
   */
  public static async momoIpnCallback(req: Request, res: Response) {
    // [DEBUG] Log toàn bộ IPN payload nhận từ MoMo
    logger.debug('[MoMo IPN] Received callback:', {
      resultCode: req.body.resultCode,
      message: req.body.message,
      orderId: req.body.orderId,
      transId: req.body.transId,
      amount: req.body.amount,
      payType: req.body.payType,
      extraData: req.body.extraData ? req.body.extraData.substring(0, 30) + '...' : 'EMPTY',
      hasSignature: !!req.body.signature,
    });

    const { resultCode, extraData } = req.body;

    // Verify signature từ MoMo
    const isValid = MomoService.verifyIpnSignature(req.body);
    if (!isValid) {
      console.error('MoMo IPN signature invalid!');
      return res.status(400).json({ message: 'Chữ ký không hợp lệ.' });
    }

    let realOrderId = '';
    try {
      const decoded = JSON.parse(Buffer.from(extraData, 'base64').toString('utf-8'));
      realOrderId = decoded.orderId;
    } catch {
      console.error('Cannot parse extraData from MoMo IPN');
    }

    if (!realOrderId) {
      return res.status(400).json({ message: 'Không tìm thấy thông tin đơn hàng.' });
    }

    try {
      const result = await processMomoPaymentResult(realOrderId, resultCode);
      if (!result.success) {
        return res.status(404).json({ message: result.message });
      }
      return res.status(200).json({ message: 'IPN received' });
    } catch (error) {
      console.error('MoMo IPN callback error:', error);
      return res.status(500).json({ message: 'Lỗi xử lý IPN.' });
    }
  }

  /**
   * MoMo Mock Submit Gateway — Chỉ dùng khi MOMO_MODE === 'mock'
   * POST /api/payments/momo/mock-submit
   * Body: { orderId, amount, redirectUrl, status: 'success' | 'fail' }
   */
  public static async momoMockSubmit(req: Request, res: Response) {
    // 1. Security Gate: Only allow if MOMO_MODE === 'mock'
    if (process.env.MOMO_MODE !== 'mock') {
      return res.status(403).json({ message: 'Chế độ giả lập MoMo (MOMO_MODE=mock) chưa được bật trên máy chủ.' });
    }

    const { orderId, amount, redirectUrl, status } = req.body;

    if (!orderId) {
      return res.status(400).json({ message: 'Thiếu mã đơn hàng.' });
    }

    // 2. Open-Redirect protection — chấp nhận mọi *.vercel.app, localhost, và FRONTEND_URL
    const allowedBase = getFrontendUrl(req);
    if (redirectUrl) {
      const isValidRedirect =
        redirectUrl.startsWith(allowedBase) ||
        redirectUrl.startsWith('http://localhost') ||
        redirectUrl.includes('.vercel.app') ||
        redirectUrl.includes('.onrender.com');

      if (!isValidRedirect) {
        return res.status(400).json({ message: 'URL chuyển hướng không hợp lệ (Open-Redirect Detected).' });
      }
    }

    const resultCode = status === 'success' ? 0 : 1006;

    try {
      await processMomoPaymentResult(orderId, resultCode);

      const targetRedirect = redirectUrl || `${allowedBase}/checkout/result`;
      const finalRedirectUrl = `${targetRedirect}?orderId=${orderId}&paymentMethod=MOMO&resultCode=${resultCode}&success=${resultCode === 0 ? 'true' : 'false'}`;

      logger.debug(`[MoMo Mock Submit] Order #${orderId} -> Result: ${status} (${resultCode})`);
      return res.status(200).json({
        success: true,
        redirectUrl: finalRedirectUrl,
      });
    } catch (error: unknown) {
      console.error('MoMo mock submit error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi xử lý MoMo Mock Submit.' });
    }
  }

  /**
   * Trang kết quả sau khi thanh toán MoMo — redirect từ MoMo về
   * GET /api/payments/momo/result?resultCode=0&orderId=...
   */
  public static async momoRedirectResult(req: Request, res: Response) {
    const { resultCode, extraData } = req.query;

    // Xác thực chữ ký redirect
    const isValid = MomoService.verifyRedirectSignature(req.query);

    if (resultCode === '0' && isValid) {
      let realOrderId: string;
      try {
        const decoded = JSON.parse(Buffer.from(extraData as string, 'base64').toString('utf-8'));
        realOrderId = decoded.orderId || '';
      } catch {
        realOrderId = '';
      }

      return res.status(200).json({
        success: true,
        orderId: realOrderId,
        message: 'Thanh toán MoMo thành công!'
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'Thanh toán MoMo thất bại hoặc bị hủy.'
      });
    }
  }

  // =========================================================================
  // VNPAY INTEGRATION
  // =========================================================================

  /**
   * Tạo URL thanh toán VNPAY
   * POST /api/payments/vnpay/create
   * Body: { orderId, amount, orderInfo, bankCode }
   */
  public static async createVnpayPayment(req: Request, res: Response) {
    const { orderId, amount, orderInfo, bankCode } = req.body;

    if (!orderId || !amount) {
      return res.status(400).json({ message: 'Vui lòng cung cấp mã đơn hàng và số tiền.' });
    }

    try {
      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) {
        return res.status(404).json({ message: 'Không tìm thấy đơn hàng.' });
      }

      // Check VNPAY Mock Mode (mặc định dùng mock sandbox có VietQR, chỉ gọi VNPay thật khi VNPAY_MODE === 'production')
      if (process.env.VNPAY_MODE !== 'production') {
        const baseUrl = getFrontendUrl(req);
        const redirectUrl = `${baseUrl}/checkout/result`;
        const mockPayUrl = `${baseUrl}/checkout/vnpay-mock?orderId=${orderId}&amount=${Math.round(amount)}&redirectUrl=${encodeURIComponent(redirectUrl)}`;
        logger.debug(`[VNPAY] Chế độ Mock Sandbox (có VietQR) đang hoạt động: ${mockPayUrl}`);
        return res.status(200).json({
          success: true,
          payUrl: mockPayUrl,
          txnRef: `${orderId}_${Date.now()}`
        });
      }

      const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1';
      const ipAddr = Array.isArray(rawIp) ? rawIp[0] : rawIp.split(',')[0].trim();

      const info = orderInfo || `TechStore - Thanh toan don hang #${orderId.substring(0, 8).toUpperCase()}`;

      const result = VnpayService.createPaymentUrl(
        ipAddr,
        orderId,
        amount,
        info,
        bankCode
      );

      if (result.success && result.payUrl) {
        return res.status(200).json({
          success: true,
          payUrl: result.payUrl,
          txnRef: result.txnRef,
        });
      } else {
        return res.status(400).json({
          success: false,
          message: result.message || 'Không thể tạo liên kết thanh toán VNPAY.',
        });
      }
    } catch (error: unknown) {
      console.error('Create VNPAY payment error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi tạo thanh toán VNPAY.' });
    }
  }

  /**
   * VNPAY Redirect Return — Trình duyệt khách hàng được redirect về sau khi thanh toán VNPAY
   * GET /api/payments/vnpay/vnpay_return
   */
  public static async vnpayReturn(req: Request, res: Response) {
    try {
      const verify = VnpayService.verifyIpn(req.query);

      const isSuccess = verify.isValid && verify.responseCode === '00';
      const baseUrl = getFrontendUrl(req);
      const redirectUrl = `${baseUrl}/checkout/result?orderId=${verify.orderId}&paymentMethod=VNPAY&vnp_ResponseCode=${verify.responseCode}&success=${isSuccess ? 'true' : 'false'}`;

      return res.redirect(redirectUrl);
    } catch (error) {
      console.error('VNPAY return error:', error);
      const baseUrl = getFrontendUrl(req);
      return res.redirect(`${baseUrl}/checkout/result?success=false`);
    }
  }

  /**
   * VNPAY IPN Callback — Server-to-server Webhook chính thức từ VNPAY
   * GET /api/payments/vnpay/vnpay_ipn
   */
  public static async vnpayIpn(req: Request, res: Response) {
    try {
      const verify = VnpayService.verifyIpn(req.query);

      // 1. Kiểm tra chữ ký checksum
      if (!verify.isValid) {
        console.error('VNPAY IPN: Chữ ký không hợp lệ (Invalid Checksum)');
        return res.status(200).json({ RspCode: '97', Message: 'Invalid Checksum' });
      }

      const result = await processVnpayPaymentResult(verify.orderId, verify.responseCode, verify.amount);
      return res.status(200).json({ RspCode: result.rspCode, Message: result.message });
    } catch (error: unknown) {
      console.error('VNPAY IPN error:', getErrorMessage(error));
      return res.status(200).json({ RspCode: '99', Message: 'Unknown error' });
    }
  }

  /**
   * VNPAY Mock Submit Gateway — Chỉ dùng khi VNPAY_MODE === 'mock'
   * POST /api/payments/vnpay/mock-submit
   * Body: { orderId, amount, redirectUrl, status: 'success' | 'fail' }
   */
  public static async vnpayMockSubmit(req: Request, res: Response) {
    // 1. Security Gate: Only allow if VNPAY_MODE === 'mock'
    if (process.env.VNPAY_MODE !== 'mock') {
      return res.status(403).json({ message: 'Chế độ giả lập VNPAY (VNPAY_MODE=mock) chưa được bật trên máy chủ.' });
    }

    const { orderId, amount, redirectUrl, status } = req.body;

    if (!orderId) {
      return res.status(400).json({ message: 'Thiếu mã đơn hàng.' });
    }

    // 2. Open-Redirect protection — chấp nhận mọi *.vercel.app, localhost, và FRONTEND_URL
    const allowedBase = getFrontendUrl(req);
    if (redirectUrl) {
      const isValidRedirect =
        redirectUrl.startsWith(allowedBase) ||
        redirectUrl.startsWith('http://localhost') ||
        redirectUrl.includes('.vercel.app') ||
        redirectUrl.includes('.onrender.com');

      if (!isValidRedirect) {
        return res.status(400).json({ message: 'URL chuyển hướng không hợp lệ (Open-Redirect Detected).' });
      }
    }

    const responseCode = status === 'success' ? '00' : '24';
    const numAmount = Number(amount) || 0;

    try {
      await processVnpayPaymentResult(orderId, responseCode, numAmount);

      const targetRedirect = redirectUrl || `${allowedBase}/checkout/result`;
      const finalRedirectUrl = `${targetRedirect}?orderId=${orderId}&paymentMethod=VNPAY&vnp_ResponseCode=${responseCode}&success=${responseCode === '00' ? 'true' : 'false'}`;

      logger.debug(`[VNPAY Mock Submit] Order #${orderId} -> Result: ${status} (${responseCode})`);
      return res.status(200).json({
        success: true,
        redirectUrl: finalRedirectUrl,
      });
    } catch (error: unknown) {
      console.error('VNPAY mock submit error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi xử lý VNPAY Mock Submit.' });
    }
  }
}

