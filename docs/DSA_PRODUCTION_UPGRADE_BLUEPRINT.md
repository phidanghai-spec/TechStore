# TechStore.vn — Tài Liệu Phân Tích & Đặc Tả Nâng Cấp Production + DSA (6 Phases)

> **Mục đích tài liệu:** Đặc tả kỹ thuật thực chiến (Zero-Slop Spec) dựa trên kết quả khảo sát trực tiếp codebase `TechStore.vn`. Thiết kế theo cơ chế **Progressive Disclosure** để các model thực thi cấp dưới (Hydrogen / Flash / Carbon) chỉ cần đọc **đúng mục Phase được giao** và các dòng file chỉ định — tiết kiệm 80–90% token ngữ cảnh và không bao giờ đoán mò.

---

## 0. Kết Quả Khảo Sát Thực Trạng Codebase (Đã Kiểm Chứng)

| Hạng mục | Thực trạng trong Codebase hiện tại | Rủi ro / Điểm nghẽn thực tế |
| :--- | :--- | :--- |
| **Database & ORM** | MySQL 8.0 + Prisma `5.14.0` (`backend/prisma/schema.prisma`) | Đúng hệ quản trị MySQL của lộ trình. Chưa có Composite Index cho lọc/sắp xếp sâu, chưa có FULLTEXT index. |
| **Docker & Hạ tầng** | Đã có `docker-compose.yml` ở gốc (`mysql`, `adminer`, `backend`, `frontend`) + `backend/Dockerfile` + `frontend/Dockerfile`. Máy host có `Docker 29.3.1` & `Compose v5.1.1`, **chưa cài `k6` CLI trực tiếp trên Windows** | Nếu gọi `k6 run` trực tiếp trên PowerShell sẽ lỗi `CommandNotFound`. Phải chạy qua container `grafana/k6`. Ngoài ra `backend/Dockerfile` chạy `node dist/index.js` chưa tự `prisma db push` khi DB trắng, và `mysql` chưa có `healthcheck`. |
| **Đặt hàng & Tồn kho** | `backend/src/controllers/order.controller.ts` (dòng 148–205) dùng `prisma.$transaction`, bên trong gọi `tx.product.findUnique` rồi mới `tx.product.update({ decrement })` | Trong MySQL InnoDB (`REPEATABLE READ`), `SELECT` thường là **non-locking snapshot read**. 100 request đồng thời cùng đọc `stock = 10`, cùng vượt qua `if (stock < qty)` và cùng trừ kho xuống **`-90`** (Overselling). Ngoài ra khi hết hàng đang trả `400` thay vì `409 Conflict`, và `Coupon.usedCount` (dòng 208–217) cũng dính TOCTOU tương tự. |
| **Bẫy Rate Limit ở Phase 0** | `backend/src/routes/order.routes.ts` (dòng 9–15): `createOrderLimiter` giới hạn **20 đơn / 15 phút / IP** (in-memory) | Khi bắn `k6` 100 VU từ 1 IP ở Phase 0, **80/100 request sẽ bị chặn `429`** trước khi chạm vào DB nếu không bật `trust proxy` + giả lập IP theo `__VU` (hoặc cấu hình ngưỡng qua biến môi trường khi test). |
| **Webhook / IPN Trùng** | `backend/src/controllers/payment.controller.ts` (dòng 46–101 & 126–190) kiểm tra `if (order.paymentStatus !== 'PAID')` bằng `findUnique` trước khi `update` | Chưa có `Idempotency-Key` trên Redis và chưa dùng Atomic State Transition, nên nếu MoMo/VNPay gọi IPN đúp đồng thời sẽ gửi **2 email xác nhận + 2 thông báo**. |
| **Tìm kiếm & Phân trang** | `backend/src/controllers/product.controller.ts` (`getProducts` dòng 101–168 & `getSuggestions` dòng 272–303) gọi `prisma.product.findMany()` **không có `take`/`skip`**, kéo **100% bảng Product + Reviews** lên RAM Node.js rồi `.filter()` + `JSON.parse(description)` + `.slice()` | Với 50.000–100.000 sản phẩm, mỗi request kéo hàng trăm MB vào V8 Heap, độ trễ $O(N)$ tăng vọt lên hàng giây hoặc gây OOM crash. |
| **Realtime & Rate Limit** | `SocketService` (`backend/src/services/socket.service.ts`) lưu room trong RAM 1 process; `express-rate-limit` (`auth.routes.ts`, `order.routes.ts`) lưu counter trong RAM từng node | Khi nhân bản `backend-1` và `backend-2`, user ở node 1 nhắn tin cho admin ở node 2 sẽ **mất realtime**, còn kẻ tấn công được nhân đôi hạn mức brute-force login ($5 \times 2 = 10$ lần). |

---

## 1. Bản Đồ Tích Hợp Cấu Trúc Dữ Liệu & Giải Thuật (DSA trong Production)

Mỗi cấu trúc dữ liệu đều giải quyết trực tiếp một bài toán hiệu năng/toàn vẹn dữ liệu trong 6 Phase (đặt module thuần TypeScript có unit test tại `backend/src/dsa/`):

1. **Canonical Lock Ordering (Sorting chống Deadlock — $O(K \log K)$) [Phase 2]:**
   - Trước khi trừ kho nhiều mặt hàng trong `$transaction`, gộp các `productId` trùng và sắp xếp tăng dần theo `productId` (`localeCompare`). Triệt tiêu hoàn toàn vòng chờ khóa (*Circular Wait Deadlock*) khi 2 khách mua `[A, B]` và `[B, A]` cùng lúc.
2. **B+Tree Composite Index & Keyset Cursor Seek ($O(\log N + K)$ thay vì $O(N)$) [Phase 3]:**
   - Thay phân trang `OFFSET` (phải quét bỏ $N$ bản ghi đầu) bằng con trỏ bộ đôi `(createdAt, id)` (hoặc `(salePrice, id)`) mã hóa Base64 URL-safe, tận dụng trực tiếp thứ tự lá của cây B+Tree trong InnoDB.
3. **Normalized Prefix Trie + Min-Heap Top-K ($O(|P| + M \log K)$) [Phase 3]:**
   - Thay thế vòng lặp quét toàn bảng trong `GET /api/products/suggestions?q=...` bằng cây tiền tố **Trie** không dấu (`backend/src/dsa/trie.ts`) kết hợp **Min-Heap kích thước $K=5$** (`backend/src/dsa/min-heap.ts`) để lấy Top-5 sản phẩm gợi ý theo điểm ưu tiên `(HOT, stock, avgRating)` trong $< 1\text{ms}$ mà không cần sort toàn bộ $M$ kết quả ($O(M \log K) \ll O(M \log M)$).
4. **L1 Doubly-Linked-List + HashMap LRU Cache ($O(1)$) + Singleflight Coalescing & L2 Redis Cache-Aside [Phase 4]:**
   - Cài đặt `LRUCache<K, V>` chuẩn DSA (`Map` + Doubly Linked List tự viết tại `backend/src/dsa/lru-cache.ts`, $O(1)$ `get`/`put`/evict) làm tầng đệm micro-cache (TTL ngắn 5–10s) kết hợp **Singleflight** (gộp các Promise đang bay cùng key) đứng trước **L2 Redis Cache-Aside** (TTL 5–15 phút) — chống tuyệt đối hiện tượng **Cache Stampede (Thundering Herd)** khi key sản phẩm HOT vừa hết hạn. Đồng bộ xóa L1 giữa `backend-1` và `backend-2` qua Redis Pub/Sub.
5. **Sliding Window Log Rate Limiter bằng Redis ZSET + Atomic Lua Script ($O(\log W)$) [Phase 4]:**
   - Dùng Sorted Set (`ZREMRANGEBYSCORE` xóa timestamp ngoài cửa sổ $\rightarrow$ `ZCARD` đếm số request hiện hành $\rightarrow$ `ZADD` ghi nhận request mới + `PEXPIRE`) gói gọn trong **1 Lua Script nguyên tử** trên Redis cho `/api/auth/login` và `/api/orders`. Chính xác tuyệt đối ở biên cửa sổ thời gian (khắc phục điểm yếu gấp đôi tải ở rìa phút của Fixed Window).

---

## 2. Quy Tắc Bắt Buộc Cho Mọi Model Thực Thi (Zero-Slop Guardrails)

1. **Không quét mù toàn repo:** Chỉ đọc đúng các file và khoảng dòng được liệt kê trong từng Phase dưới đây.
2. **Nghiêm cấm:** `any`, `@ts-ignore`, `eslint-disable`, `console.log` mới trong `backend/src/` (dùng `logger` từ `backend/src/utils/logger.ts`), hoặc sửa test cũ cho dễ pass.
3. **Giữ tương thích ngược 100%:** Các API cũ Frontend đang gọi (`GET /api/products?page=1&limit=20`, `POST /api/orders`, `GET /api/products/:slug`, Socket.io events) phải giữ nguyên cấu trúc JSON trả về (chỉ mở rộng thêm field mới như `nextCursor` hoặc header `X-Cache`, `X-Backend-Instance`).
4. **Cổng kiểm chứng bắt buộc cuối mỗi Phase:**
   - Trong `backend`: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` đều phải exit `0`.
   - Chạy lệnh nghiệm thu thực tế trên terminal (Docker / `k6` / `curl` / `EXPLAIN ANALYZE`) và ghi số liệu thật, **tuyệt đối không bịa số liệu**.
   - Commit checkpoint rõ ràng cuối mỗi Phase theo Conventional Commits.

---

## 3. Đặc Tả Chi Tiết Từng Phase

### PHASE 0: Tạo Nhánh & Đo Mốc Ban Đầu (Baseline)

- **File cần đọc duy nhất:**
  - `backend/src/controllers/order.controller.ts` (dòng 26–73, 148–206, 288–306)
  - `backend/src/routes/order.routes.ts` (dòng 1–31)
  - `docker-compose.yml` (dòng 1–45)
- **Đầu việc chi tiết:**
  1. Tạo nhánh mới từ `main`: `git checkout -b feat/production-upgrade`.
  2. Khởi động MySQL (`docker compose up -d mysql`) và đảm bảo schema + dữ liệu mẫu sẵn sàng; tạo script chuẩn bị dữ liệu benchmark `benchmarks/setup-flash-sale.ts` (tạo hoặc reset 1 sản phẩm cố định có `slug: "flash-sale-iphone-16"`, `stock: 10`, `salePrice: 20000000` và in ra `productId`).
  3. **Lưu ý xử lý bẫy Rate Limit khi đo Baseline Overselling:** Trong `backend/src/index.ts` bật `app.set('trust proxy', 1)` để mỗi VU trong `k6` gửi header `X-Forwarded-For: 10.0.0.${__VU}` được nhận diện là 100 khách hàng khác nhau (không bị `createOrderLimiter` 20 req/IP chặn 429 làm sai lệch bài đo tồn kho!).
  4. Viết `benchmarks/k6-flash-sale.js`: 100 VUs chạy đồng thời (`per-vu-iterations`, `vus: 100`, `iterations: 1`), mỗi VU gửi `POST /api/orders` mua `quantity: 1` sản phẩm `flash-sale-iphone-16` với `X-Forwarded-For` riêng theo `__VU`.
  5. Chạy `k6` thông qua Docker (vì Windows host chưa cài `k6` binary):
     ```powershell
     docker run --rm -i grafana/k6 run -e BASE_URL=http://host.docker.internal:5000 -e PRODUCT_ID=<ID> - < benchmarks/k6-flash-sale.js
     ```
  6. Truy vấn lại MySQL kiểm tra `SELECT stock FROM Product WHERE id = '<ID>'` và `SELECT COUNT(*), SUM(quantity) FROM OrderItem WHERE productId = '<ID>'`.
  7. Ghi toàn bộ kết quả thật (số HTTP 201, số HTTP 400/409/500, tồn kho sau test bị âm hoặc tổng bán > 10, latency `avg`/`p95`/`max`, RPS) vào `benchmarks/baseline.md`.
- **Tiêu chí nghiệm thu (Terminal Gate):**
  - Tái hiện rõ lỗi overselling (tồn kho `< 0` hoặc tổng số lượng bán `> 10`, hoặc deadlock/race thực tế) và lưu đầy đủ log thật vào `benchmarks/baseline.md`.
  - Commit: `test(benchmark): capture phase 0 overselling baseline with k6`.

---

### PHASE 1: Scale Ngang Với Docker, Nginx & Redis Adapter

- **File cần đọc duy nhất:**
  - `docker-compose.yml` (dòng 1–64)
  - `backend/Dockerfile` (dòng 1–21)
  - `backend/src/index.ts` (dòng 28–104)
  - `backend/src/services/socket.service.ts` (dòng 1–45)
- **Đầu việc chi tiết:**
  1. Cài đặt gói Redis & Socket.io Redis Adapter trong `backend`:
     `npm install ioredis @socket.io/redis-adapter`
  2. Tạo `backend/src/services/redis.service.ts`: quản lý kết nối `ioredis` chính (`redisClient`) + cặp `pubClient`/`subClient` cho Socket.io, có cơ chế graceful fallback / healthcheck khi chạy unit test không bật Redis.
  3. Trong `backend/src/index.ts`:
     - Bật `app.set('trust proxy', 1)`.
     - Gắn middleware trả response header `X-Backend-Instance: process.env.INSTANCE_ID || os.hostname()` cho mọi request và thêm `instanceId` vào JSON của `/api/health`.
     - Chỉ chạy tác vụ `[Auto-Clean]` khi `process.env.INSTANCE_ID !== 'backend-2'` (tránh 2 instance cùng ghi đè DB lúc khởi động).
  4. Tích hợp `createAdapter(pubClient, subClient)` vào `SocketService.init()` (`backend/src/services/socket.service.ts`) khi có `REDIS_URL`.
  5. Tạo `nginx/nginx.conf`:
     - `upstream techstore_backend` chia tải Round-Robin sang `backend-1:5000` và `backend-2:5000`.
     - Cấu hình đầy đủ proxy headers (`Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`) và hỗ trợ WebSocket (`proxy_http_version 1.1`, `Upgrade`, `Connection "upgrade"`, `proxy_read_timeout 86400s`).
  6. Cập nhật `docker-compose.yml` ở thư mục gốc:
     - `mysql` (MySQL 8.0 + `healthcheck: mysqladmin ping`).
     - `redis` (`redis:7-alpine` + `healthcheck: redis-cli ping`, port `6379:6379`).
     - `db-init` (one-shot chạy `npx prisma db push --skip-generate` sau khi `mysql` healthy để cả 2 backend không tranh chấp DDL).
     - `backend-1` (`INSTANCE_ID=backend-1`, port host `5001:5000` để phục vụ bài test nối thẳng từng node) & `backend-2` (`INSTANCE_ID=backend-2`, port host `5002:5000`).
     - `nginx` (`nginx:1.27-alpine`, port **`5000:80`** để tương thích 100% với `NEXT_PUBLIC_API_URL=http://localhost:5000` của Frontend và script cũ!).
     - `frontend` (`3000:3000`, `depends_on: [nginx]`).
  7. Viết script kiểm chứng Socket liên node `benchmarks/verify-socket-cluster.ts` (dùng `socket.io-client` có sẵn hoặc cài devDependency): Client 1 nối thẳng `http://localhost:5001` (`backend-1`) join room `cluster-test`, Client 2 nối thẳng `http://localhost:5002` (`backend-2`) join room `cluster-test` và emit/nhận sự kiện xuyên qua Redis Adapter.
- **Tiêu chí nghiệm thu (Terminal Gate):**
  - `docker compose up -d --build` lên xanh toàn bộ container (`docker compose ps`).
  - Gọi 6 lần `curl.exe -s http://localhost:5000/api/health` thấy `instanceId` luân phiên đều `backend-1`, `backend-2`, `backend-1`, `backend-2`...
  - Chạy `npx tsx benchmarks/verify-socket-cluster.ts` pass 100% (2 client trên 2 cổng `5001` và `5002` nhận được tin nhắn realtime của nhau).
  - Commit: `feat(infra): scale backend horizontally with nginx, redis 7, and socket.io redis adapter`.

---

### PHASE 2: Chống Âm Kho & Chống Trùng Đơn (Concurrency & DSA Lock Ordering)

- **File cần đọc duy nhất:**
  - `backend/src/controllers/order.controller.ts` (dòng 26–295)
  - `backend/src/controllers/payment.controller.ts` (dòng 46–210)
  - `backend/src/routes/order.routes.ts` & `backend/src/routes/payment.routes.ts`
- **Đầu việc chi tiết:**
  1. **DSA Canonical Lock Ordering (`backend/src/dsa/lock-order.ts`):**
     - Viết hàm chuẩn hóa giỏ hàng: gộp các dòng trùng `productId` (cộng dồn `quantity`, chặn `quantity <= 0` hoặc `NaN`) và sắp xếp mảng theo thứ tự từ điển `productId` tăng dần (`O(K log K)`) trước khi bước vào transaction để chống Deadlock chéo giữa nhiều đơn hàng đa sản phẩm.
  2. **Refactor `OrderController.createOrder` (`backend/src/controllers/order.controller.ts`):**
     - Đưa việc trừ kho lên **Atomic Conditional Update** ngay trong `prisma.$transaction`:
       ```ts
       const deducted = await tx.product.updateMany({
         where: { id: item.productId, stock: { gte: item.quantity } },
         data: { stock: { decrement: item.quantity } }
       });
       if (deducted.count === 0) {
         throw new HttpError(409, `Sản phẩm "${item.productName}" đã hết hàng hoặc không đủ tồn kho.`);
       }
       ```
     - Áp dụng Atomic Conditional Update tương tự cho `Coupon`:
       `tx.coupon.updateMany({ where: { id: couponIdToUpdate, isActive: true, usedCount: { lt: coupon.maxUsage } }, data: { usedCount: { increment: 1 } } })` — nếu `count === 0` thì ném `HttpError(409, 'Mã giảm giá vừa hết lượt sử dụng.')`.
     - Khi bắt lỗi `HttpError` có `status === 409` (hoặc hết hàng ngay bước kiểm tra sớm dòng 60), trả về đúng mã **`409 Conflict`**! (Thêm alias route `router.post('/checkout', ...)` trỏ cùng handler với `router.post('/', ...)` trong `order.routes.ts` để hỗ trợ cả `/api/orders` lẫn `/api/orders/checkout`).
  3. **Middleware `idempotencyMiddleware` trên Redis (`backend/src/middleware/idempotency.middleware.ts`):**
     - Đọc header `Idempotency-Key` (nếu không gửi header thì cho đi qua bình thường để không gãy Frontend cũ; riêng với webhook `/api/payments/momo/ipn` và `/api/payments/vnpay/vnpay_ipn`, nếu thiếu header thì tự trích khóa tất định từ `momo:${orderId}:${transId || resultCode}` / `vnpay:${vnp_TxnRef}:${vnp_TransactionNo || vnp_ResponseCode}`).
     - Dùng `SET idem:<scope>:<key> '{"state":"IN_PROGRESS"}' NX EX 86400`:
       - Nếu key đang `IN_PROGRESS` (request song song gửi đúp): trả `409 Conflict` (`Yêu cầu đang được xử lý`) hoặc chờ ngắn nhận kết quả.
       - Nếu key đã `COMPLETED`: trả lại ngay `{ statusCode, body }` đã lưu cùng header `X-Idempotent-Replay: true` mà **không chạy lại controller**.
       - Khi response hoàn tất thành công (`2xx` hoặc `4xx` nghiệp vụ ổn định), lưu `{ state: 'COMPLETED', statusCode, body }` với `EX 86400` (TTL 24h); nếu lỗi `5xx` thì `DEL` key để client được phép retry.
     - Kết hợp Atomic Update `updateMany({ where: { id, paymentStatus: 'PENDING' } })` trong `payment.controller.ts` để khóa cứng lớp thứ 2 ở tầng DB.
  4. Bổ sung unit test cho `lock-order.ts` và state machine Idempotency vào `backend/src/__tests__/`.
- **Tiêu chí nghiệm thu (Terminal Gate):**
  - Reset sản phẩm `flash-sale-iphone-16` về `stock = 10`, chạy lại `k6` (100 VU qua cổng Nginx `localhost:5000`):
    - **Đúng 10 đơn trả `201 Created`**, **90 đơn trả `409 Conflict`**, **tồn kho trong MySQL bằng đúng `0`** (`stock = 0`, tổng `OrderItem.quantity = 10`).
  - Bắn 5 request `POST http://localhost:5000/api/orders` liên tiếp/song song với cùng `Idempotency-Key: test-idem-001` $\rightarrow$ DB chỉ sinh **đúng 1 bản ghi `Order`**, 4 request sau nhận kết quả replay (`X-Idempotent-Replay: true`).
  - Commit: `feat(concurrency): atomic stock deduction, canonical lock ordering, and redis idempotency`.

---

### PHASE 3: Tối Ưu MySQL Trên Tập Dữ Liệu Lớn & DSA Tìm Kiếm (Trie + Heap + Keyset)

- **File cần đọc duy nhất:**
  - `backend/prisma/schema.prisma` (dòng 87–115)
  - `backend/src/controllers/product.controller.ts` (dòng 1–200, 260–328)
- **Đầu việc chi tiết:**
  1. **Script Seed Lớn (`backend/prisma/seed-large.ts`):**
     - Dùng `prisma.product.createMany` theo lô (`batchSize = 2500`) để sinh nhanh **60.000 sản phẩm** đa dạng danh mục, hãng, mức giá, RAM/Storage, trạng thái `HOT`/`BEST_SELLER`/`NORMAL` trong < 15 giây (kèm cờ dọn sạch hoặc giữ sản phẩm gốc để không hỏng dữ liệu demo).
  2. **Đo `EXPLAIN ANALYZE` Trước Tối Ưu:**
     - Chạy `EXPLAIN ANALYZE` trực tiếp trên MySQL container với câu truy vấn lọc theo `isVisible`, `categoryId`, `brand`, khoảng `salePrice`, tìm kiếm từ khóa và phân trang sâu `LIMIT 20 OFFSET 40000` (cũng như đo thời gian thực tế của `GET /api/products?page=2000&limit=20` hiện đang load 60.000 dòng lên RAM!). Lưu kết quả vào `benchmarks/mysql-explain-before.md`.
  3. **Nâng Cấp Schema & Composite Indexes (`backend/prisma/schema.prisma`):**
     - Bổ sung các cột chuẩn hóa sẵn khi ghi vào `Product` (tránh `JSON.parse` và `reviews` join trên mỗi lần đọc danh sách):
       - `searchNormalized String @default("")` (lưu `removeVietnameseTones(name + ' ' + brand + ' ' + tags)`)
       - `ramSpec String? @db.VarChar(32)`
       - `storageSpec String? @db.VarChar(32)`
       - `avgRating Float @default(0)` & `ratingsCount Int @default(0)` (cập nhật khi duyệt/thêm review).
     - Bổ sung **Composite Indexes** tối ưu cho B+Tree Range & Keyset Pagination:
       - `@@index([isVisible, createdAt(sort: Desc), id(sort: Desc)])`
       - `@@index([isVisible, categoryId, createdAt(sort: Desc), id(sort: Desc)])`
       - `@@index([isVisible, brand, salePrice, id])`
       - `@@index([isVisible, salePrice, id])`
       - `@@fulltext([name, brand, tags, searchNormalized])`
     - Tạo Prisma migration (`prisma migrate dev` hoặc xuất file SQL migration chuẩn trong `backend/prisma/migrations/` + apply vào MySQL).
  4. **Chuyển `GET /api/products` sang Truy Vấn DB Thực Thụ + Cursor-Based (Keyset) Pagination:**
     - Tuyệt đối bỏ kiểu `findMany()` kéo toàn bảng về JS `.filter()`! Đẩy toàn bộ điều kiện lọc (`categoryId`, `brand`, `salePrice`, `ramSpec`, `storageSpec`, `searchNormalized` / Fulltext) xuống MySQL.
     - Hỗ trợ **Cursor-based Pagination** qua query param `?cursor=<base64(createdAt|id)>&limit=20`:
       - Giải mã cursor thành `(cursorCreatedAt, cursorId)`, sinh điều kiện Keyset:
         `OR: [{ createdAt: { lt: cursorCreatedAt } }, { createdAt: cursorCreatedAt, id: { lt: cursorId } }]`
       - Lấy `take: limitNum + 1` để biết `hasNextPage` mà không cần `COUNT(*)` tốn kém ở trang sâu; trả về `pagination: { nextCursor, hasNextPage, limit, ... }`.
       - Nếu client cũ không truyền `cursor` mà truyền `page`, vẫn dùng `skip/take` trực tiếp ở tầng SQL (`take: limitNum, skip`) để tương thích ngược 100% với Frontend hiện tại!
  5. **DSA Prefix Trie + Min-Heap Top-K cho Autocomplete (`backend/src/dsa/trie.ts` & `backend/src/dsa/min-heap.ts`):**
     - Xây dựng `PrefixTrie` hỗ trợ chèn từ khóa không dấu và tìm tập ID theo tiền tố trong $O(|P|)$, kết hợp `MinHeap` giữ đúng $K = 5$ ứng viên có điểm xếp hạng cao nhất trong $O(M \log K)$ cho `GET /api/products/suggestions?q=...` (nạp lazy và cập nhật tức thời khi thêm/sửa/xóa sản phẩm).
  6. Chạy lại `EXPLAIN ANALYZE` sau tối ưu và lưu so sánh vào `benchmarks/mysql-explain-after.md`.
- **Tiêu chí nghiệm thu (Terminal Gate):**
  - `EXPLAIN ANALYZE` xác nhận sử dụng Index (`Index range scan` / `Index lookup` thay vì `Table scan`) và không còn quét 60.000 dòng trên RAM.
  - So sánh độ trễ trang đầu (`cursor` đầu) và trang sâu (sau 50.000 bản ghi bằng `cursor`): độ trễ giữ ổn định mức một vài ms thay vì suy thoái tuyến tính như `OFFSET 50000`.
  - Unit test kiểm chứng `PrefixTrie`, `MinHeap`, và `encodeCursor/decodeCursor` pass 100%.
  - Commit: `perf(db-dsa): composite indexes, keyset pagination, and trie+minheap autocomplete`.

---

### PHASE 4: Caching (L1 LRU + L2 Redis Cache-Aside) & Redis Sliding Window Rate Limiting

- **File cần đọc duy nhất:**
  - `backend/src/controllers/product.controller.ts`
  - `backend/src/controllers/admin-product.controller.ts`
  - `backend/src/controllers/order.controller.ts`
  - `backend/src/routes/auth.routes.ts` & `backend/src/routes/order.routes.ts`
- **Đầu việc chi tiết:**
  1. **DSA `LRUCache` (`backend/src/dsa/lru-cache.ts`) + `CacheService` (`backend/src/services/cache.service.ts`):**
     - Tự cài đặt `LRUCache<K, V>` chuẩn cấu trúc **HashMap + Doubly Linked List** ($O(1)$ mọi thao tác `get`, `set`, `delete`, tự đẩy nút vừa truy cập lên đầu danh sách và đuổi nút ít dùng nhất ở cuối khi đầy dung lượng, kèm `expiresAt`).
     - Xây dựng `CacheService` theo mô hình **Cache-Aside + Singleflight (chống Cache Stampede)**:
       - Chi tiết sản phẩm (`cache:product:slug:<slug>`, TTL Redis 600s = 10 phút, L1 TTL 5s).
       - Danh mục & dữ liệu trang chủ (`cache:categories`, `cache:home:featured`, TTL Redis 300s = 5 phút).
       - Đặt response header tường minh **`X-Cache: HIT`** (hoặc `HIT-L1` / `HIT-REDIS` chuẩn hóa là `HIT`) khi trúng cache và **`X-Cache: MISS`** khi phải đọc MySQL.
  2. **Cache Invalidation Tức Thời + Đồng Bộ Đa Node Qua Redis Pub/Sub:**
     - Viết `CacheService.invalidateProduct({ id, slug, oldSlug })`: xóa ngay key trên Redis, xóa khỏi L1 LRU và `PrefixTrie`, đồng thời `PUBLISH cache:invalidate` để các backend instance khác cũng xóa L1/Trie của chúng trong $< 2\text{ms}$!
     - Gắn `invalidateProduct` vào mọi điểm thay đổi giá/tồn kho/thông tin sản phẩm:
       - `AdminProductController.createProduct`, `updateProduct`, `deleteProduct`, `stockIn`, `stockOut`.
       - `OrderController.createOrder`, `OrderController.cancelOrder`, và hoàn kho khi thanh toán lỗi trong `payment.controller.ts`.
  3. **DSA Sliding Window Rate Limiter trên Redis (`backend/src/middleware/redis-rate-limit.middleware.ts`):**
     - Viết Lua Script nguyên tử dùng Redis `ZSET` (Sliding Window Log):
       1. `ZREMRANGEBYSCORE key 0 (now - windowMs)`
       2. `count = ZCARD key`
       3. Nếu `count >= max`: trả `[0, count, retryAfterMs]` $\rightarrow$ middleware trả **`429 Too Many Requests`** kèm header `Retry-After` và `X-RateLimit-Remaining: 0`.
       4. Ngược lại: `ZADD key now member`, `PEXPIRE key windowMs`, trả `[1, count + 1, 0]`.
     - Gắn vào:
       - `POST /api/auth/login` (5 requests / 15 phút / IP).
       - `POST /api/orders` và alias `POST /api/orders/checkout` (ngưỡng cấu hình được qua `ORDER_RATE_LIMIT_MAX`, mặc định 20 requests / 15 phút / IP).
- **Tiêu chí nghiệm thu (Terminal Gate):**
  - Gọi `curl.exe -i http://localhost:5000/api/products/<slug>` lần 1 $\rightarrow$ `X-Cache: MISS`; gọi lần 2 (kể cả rơi vào backend instance còn lại!) $\rightarrow$ `X-Cache: HIT`.
  - Dùng API Admin `PUT /api/admin/products/:id` đổi `salePrice` $\rightarrow$ gọi lại `GET /api/products/:slug` thấy `X-Cache: MISS` và trả ra **ngay lập tức giá mới**, gọi tiếp lần nữa lại `X-Cache: HIT`.
  - Spam `POST /api/auth/login` 6 lần liên tiếp (chia đều qua 2 instance sau Nginx) $\rightarrow$ lần thứ 6 bị chặn đúng **`429 Too Many Requests`** (chứng minh bộ đếm dùng chung trên Redis chứ không bị nhân đôi theo số instance).
  - Commit: `feat(cache-ratelimit): l1 lru + redis cache-aside with invalidation and sliding window lua limiter`.

---

### PHASE 5: Benchmark Tổng Hợp & Tài Liệu Hóa Kiến Trúc

- **File cần đọc duy nhất:**
  - `benchmarks/baseline.md`
  - `README.md` (dòng 1–120)
  - `CLAUDE.md` (dòng 1–55)
- **Đầu việc chi tiết:**
  1. Chạy lại bộ kịch bản `k6` đầy đủ trên hệ thống đã nâng cấp (gồm kịch bản 1: Flash Sale 100 VU mua 10 sản phẩm chống overselling; kịch bản 2: Read-heavy Catalog & Product Detail & Autocomplete dưới tải cao có Cache + Index + Trie), xuất số liệu thật vào `benchmarks/after.md`.
  2. Tạo `ARCHITECTURE.md` ở thư mục gốc gồm:
     - Sơ đồ kiến trúc tổng thể bằng Mermaid (Client $\rightarrow$ Nginx Round-Robin + WS Upgrade $\rightarrow$ `backend-1` & `backend-2` [L1 LRU + Trie/MinHeap] $\leftrightarrow$ Redis 7 [Cache, Lua Rate Limit, Idempotency, Socket Pub/Sub] & MySQL 8 [Atomic Lock, Composite B+Tree & Keyset]).
     - Bảng đối chiếu định lượng **Trước vs Sau** (từ `benchmarks/baseline.md`, `benchmarks/mysql-explain-*.md`, và `benchmarks/after.md`) kèm độ phức tạp thuật toán $O(\cdot)$.
     - Phân tích ngắn gọn các **Đánh đổi kỹ thuật (Trade-offs)**: Atomic Update vs `SELECT FOR UPDATE`, Keyset Cursor vs Jumping Page Number (`OFFSET`), Cache-Aside TTL + Pub/Sub Invalidation vs Write-Through, Sliding Window ZSET Memory vs Fixed Window Counter.
  3. Cập nhật `README.md` và mục Index trong `CLAUDE.md` (giữ `CLAUDE.md <= 150` dòng theo chuẩn Zero-Slop): dẫn link tới `ARCHITECTURE.md` và hướng dẫn chạy toàn bộ hệ thống bằng đúng 1 lệnh `docker compose up -d --build`.
  4. Dọn sạch dữ liệu seed 60k nếu cần (hoặc tách script `npm run seed:large` riêng khỏi `seed` mặc định để `docker compose up` lần đầu khởi tạo nhanh gọn).
- **Tiêu chí nghiệm thu (Terminal Gate):**
  - Chạy toàn bộ cổng kiểm chứng:
    - Backend: `npm test` (tất cả unit test cũ + unit test DSA/Concurrency mới pass 100%), `npm run lint`, `npm run typecheck`, `npm run build`.
    - Frontend: `npm run typecheck`, `npm run lint`, `npm run build`.
  - Test dựng mới từ đầu: `docker compose down -v` rồi `docker compose up -d --build` $\rightarrow$ toàn bộ container (`mysql`, `redis`, `backend-1`, `backend-2`, `nginx`, `frontend`) lên xanh và truy cập `http://localhost:3000` + `http://localhost:5000/api/health` hoạt động hoàn chỉnh.
  - Commit: `docs(architecture): add final benchmarks, architecture trade-offs, and one-command docker guide`.
