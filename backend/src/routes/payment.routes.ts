import { Router } from 'express';
import { PaymentController } from '../controllers/payment.controller';
import { createIdempotencyMiddleware } from '../middleware/idempotency.middleware';

const router = Router();

const momoIpnIdempotency = createIdempotencyMiddleware('momo-ipn', (req) => {
  const orderId = req.body?.orderId;
  const transId = req.body?.transId ?? req.body?.resultCode;
  return orderId ? `${orderId}:${transId ?? '0'}` : null;
});

const vnpayIpnIdempotency = createIdempotencyMiddleware('vnpay-ipn', (req) => {
  const txnRef = req.query?.vnp_TxnRef;
  const txNo = req.query?.vnp_TransactionNo ?? req.query?.vnp_ResponseCode;
  return typeof txnRef === 'string' && txnRef ? `${txnRef}:${String(txNo ?? '00')}` : null;
});

// MoMo payment routes
router.post('/momo/create', PaymentController.createMomoPayment);
router.post('/momo/ipn', momoIpnIdempotency, PaymentController.momoIpnCallback);
router.get('/momo/result', PaymentController.momoRedirectResult);
router.post('/momo/mock-submit', PaymentController.momoMockSubmit);

// VNPAY payment routes
router.post('/vnpay/create', PaymentController.createVnpayPayment);
router.get('/vnpay/vnpay_return', PaymentController.vnpayReturn);
router.get('/vnpay/vnpay_ipn', vnpayIpnIdempotency, PaymentController.vnpayIpn);
router.post('/vnpay/mock-submit', PaymentController.vnpayMockSubmit);

export default router;
