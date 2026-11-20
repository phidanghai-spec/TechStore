import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { Response, NextFunction } from 'express';
import { VnpayService } from '../services/vnpay.service';
import { MomoService } from '../services/momo.service';
import { requireAdmin, AuthenticatedRequest } from '../middleware/auth.middleware';
import { isRankEligible } from '../controllers/coupon.controller';
import { getErrorMessage } from '../types/common';

describe('VnpayService signature & URL generation', () => {
  it('generates a valid payment URL and passes verifyIpn with matching checksum', () => {
    const result = VnpayService.createPaymentUrl(
      '127.0.0.1',
      'ORDER123456',
      25990000,
      'Thanh toan TechStore'
    );

    assert.equal(result.success, true);
    assert.ok(result.payUrl);

    const url = new URL(result.payUrl);
    const params: Record<string, string> = {};
    url.searchParams.forEach((val, key) => {
      params[key] = val;
    });

    const verified = VnpayService.verifyIpn(params);
    assert.equal(verified.isValid, true);
    assert.equal(verified.orderId, 'ORDER123456');
    assert.equal(verified.amount, 25990000);
  });

  it('rejects tampered amount in verifyIpn', () => {
    const result = VnpayService.createPaymentUrl('127.0.0.1', 'ORDER999', 1000000, 'Test');
    assert.ok(result.payUrl);
    const url = new URL(result.payUrl);
    const params: Record<string, string> = {};
    url.searchParams.forEach((val, key) => {
      params[key] = val;
    });
    params['vnp_Amount'] = '100';

    const verified = VnpayService.verifyIpn(params);
    assert.equal(verified.isValid, false);
  });
});

describe('MomoService HMAC-SHA256 verification', () => {
  it('verifies valid IPN signature and rejects invalid signature', () => {
    const secretKey = process.env.MOMO_SECRET_KEY || 'at67qH6mk8w5Y1nAyMoTKhpAoTkJbW17';
    const accessKey = process.env.MOMO_ACCESS_KEY || 'klm05TvNBzhg7h7j';
    const payload: Record<string, string | number> = {
      partnerCode: 'MOMOBKUN20180529',
      orderId: 'REQ-1',
      requestId: 'REQ-1',
      amount: 500000,
      orderInfo: 'TechStore',
      orderType: 'momo_wallet',
      transId: 123456789,
      resultCode: 0,
      message: 'Successful',
      payType: 'qr',
      responseTime: 1700000000,
      extraData: 'e30=',
    };

    const rawSignature = [
      `accessKey=${accessKey}`,
      `amount=${payload.amount}`,
      `extraData=${payload.extraData}`,
      `message=${payload.message}`,
      `orderId=${payload.orderId}`,
      `orderInfo=${payload.orderInfo}`,
      `orderType=${payload.orderType}`,
      `partnerCode=${payload.partnerCode}`,
      `payType=${payload.payType}`,
      `requestId=${payload.requestId}`,
      `responseTime=${payload.responseTime}`,
      `resultCode=${payload.resultCode}`,
      `transId=${payload.transId}`,
    ].join('&');

    const signature = crypto.createHmac('sha256', secretKey).update(rawSignature).digest('hex');

    assert.equal(MomoService.verifyIpnSignature({ ...payload, signature }), true);
    assert.equal(MomoService.verifyIpnSignature({ ...payload, signature: 'tampered_sig' }), false);
  });
});

describe('Auth & Loyalty Business Logic', () => {
  it('requireAdmin blocks non-admin users with 403 and allows ADMIN', () => {
    let statusCode = 0;
    const res = {
      status(code: number) {
        statusCode = code;
        return { json: () => undefined };
      },
    } as unknown as Response;

    let nextCalls = 0;
    const next = (() => {
      nextCalls += 1;
    }) as unknown as NextFunction;

    requireAdmin({ user: { id: 'u1', email: 'c@test.vn', role: 'CUSTOMER' } } as AuthenticatedRequest, res, next);
    assert.equal(statusCode, 403);
    assert.equal(nextCalls, 0);

    requireAdmin({ user: { id: 'a1', email: 'a@test.vn', role: 'ADMIN' } } as AuthenticatedRequest, res, next);
    assert.equal(nextCalls, 1);
  });

  it('isRankEligible enforces SILVER < GOLD < PLATINUM hierarchy', () => {
    assert.equal(isRankEligible('SILVER', 'ALL'), true);
    assert.equal(isRankEligible('SILVER', 'GOLD'), false);
    assert.equal(isRankEligible('GOLD', 'GOLD'), true);
    assert.equal(isRankEligible('GOLD', 'PLATINUM'), false);
    assert.equal(isRankEligible('PLATINUM', 'GOLD'), true);
  });

  it('getErrorMessage safely extracts message from unknown errors', () => {
    assert.equal(getErrorMessage(new Error('DB failed')), 'DB failed');
    assert.equal(getErrorMessage('string error'), 'string error');
  });
});
