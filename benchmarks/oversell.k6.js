import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

export const options = {
  scenarios: {
    flash_sale: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      maxDuration: '30s',
    },
  },
};

const status201 = new Counter('status_201');
const status409 = new Counter('status_409');
const status400 = new Counter('status_400');
const status429 = new Counter('status_429');
const status500 = new Counter('status_500');
const statusOther = new Counter('status_other');

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:5000';
const PRODUCT_ID = __ENV.PRODUCT_ID || '';
const COUPON_CODE = __ENV.COUPON_CODE || '';

export default function () {
  const payload = {
    customerName: `K6 User ${__VU}`,
    customerPhone: `0900000${String(__VU).padStart(3, '0')}`,
    customerEmail: `k6-${__VU}@bench.local`,
    customerAddress: 'HCM Benchmark Street',
    paymentMethod: 'COD',
    items: [{ productId: PRODUCT_ID, quantity: 1 }],
    ...(COUPON_CODE ? { couponCode: COUPON_CODE } : {}),
  };

  const res = http.post(`${BASE_URL}/api/orders`, JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': `203.0.113.${__VU}`,
    },
    timeout: '20s',
  });

  if (res.status === 201) status201.add(1);
  else if (res.status === 409) status409.add(1);
  else if (res.status === 400) status400.add(1);
  else if (res.status === 429) status429.add(1);
  else if (res.status === 500) status500.add(1);
  else statusOther.add(1);

  check(res, {
    'status is 201 or 409': (r) => r.status === 201 || r.status === 409,
  });
}
