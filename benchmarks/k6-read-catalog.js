import http from 'k6/http';
import { check } from 'k6';
import { Trend } from 'k6/metrics';

const detailDuration = new Trend('product_detail_duration_ms');
const cursorDuration = new Trend('deep_cursor_duration_ms');
const suggestDuration = new Trend('trie_suggestions_duration_ms');

export const options = {
  scenarios: {
    read_heavy: {
      executor: 'constant-vus',
      vus: Number(__ENV.VUS || 50),
      duration: __ENV.DURATION || '10s',
    },
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:5000';
const PRODUCT_SLUG = __ENV.PRODUCT_SLUG || 'flash-sale-iphone-16-pro-max-256gb';
const DEEP_CURSOR = __ENV.DEEP_CURSOR || 'eyJ0IjoiMjAyNi0xMi0wNFQxMjowMDowMC4wMDBaIiwiaSI6Inp6enoifQ';

export default function () {
  const r1 = http.get(`${BASE_URL}/api/products/${PRODUCT_SLUG}`);
  detailDuration.add(r1.timings.duration);
  check(r1, { 'detail 200': (r) => r.status === 200 });

  const r2 = http.get(`${BASE_URL}/api/products?cursor=${DEEP_CURSOR}&limit=20`);
  cursorDuration.add(r2.timings.duration);
  check(r2, { 'deep cursor 200': (r) => r.status === 200 });

  const r3 = http.get(`${BASE_URL}/api/products/suggestions?q=apple`);
  suggestDuration.add(r3.timings.duration);
  check(r3, { 'suggestions 200': (r) => r.status === 200 });
}
