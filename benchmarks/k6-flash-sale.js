import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const status201 = new Counter('http_status_201');
const status400 = new Counter('http_status_400');
const status409 = new Counter('http_status_409');
const status429 = new Counter('http_status_429');
const status500 = new Counter('http_status_500');

export const options = {
  scenarios: {
    flash_sale_burst: {
      executor: 'per-vu-iterations',
      vus: Number(__ENV.VUS || 100),
      iterations: 1,
      maxDuration: '60s',
    },
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:5000';
const PRODUCT_ID = __ENV.PRODUCT_ID;

export default function () {
  if (!PRODUCT_ID) {
    throw new Error('PRODUCT_ID env var is required');
  }

  const payload = JSON.stringify({
    customerName: `Flash Buyer ${__VU}`,
    customerPhone: `090000${String(__VU).padStart(4, '0')}`,
    customerEmail: `vu${__VU}@benchmark.local`,
    customerAddress: '123 Benchmark St, HCMC',
    paymentMethod: 'COD',
    items: [{ productId: PRODUCT_ID, quantity: 1 }],
  });

  const headers = {
    'Content-Type': 'application/json',
    'X-Forwarded-For': `10.10.${Math.floor(__VU / 250)}.${(__VU % 250) + 1}`,
  };

  if (__ENV.USE_IDEMPOTENCY === '1') {
    headers['Idempotency-Key'] = `k6-vu-${__VU}-${Date.now()}`;
  }

  const res = http.post(`${BASE_URL}/api/orders`, payload, { headers });

  if (res.status === 201) status201.add(1);
  else if (res.status === 400) status400.add(1);
  else if (res.status === 409) status409.add(1);
  else if (res.status === 429) status429.add(1);
  else if (res.status >= 500) status500.add(1);

  check(res, {
    'handled without 5xx': (r) => r.status < 500,
  });
}
