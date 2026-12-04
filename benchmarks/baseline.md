# Phase 0 — Baseline Benchmark Report (Trước Tối Ưu)

- **Ngày đo:** 2026-12-05
- **Nhánh:** `feat/production-upgrade` (từ `main` commit `04cf907`)
- **Môi trường:** Single Node.js backend (`localhost:5000`) + MySQL 8.0 Docker (`techstore_mysql`), công cụ tải `grafana/k6` (Docker).
- **Kịch bản (`benchmarks/k6-flash-sale.js`):** 100 VUs đồng thời (`per-vu-iterations`, mỗi VU mua 1 sản phẩm `flash-sale-iphone-16` có tồn kho ban đầu `stock = 10`, giả lập 100 IP khác nhau qua `X-Forwarded-For`).

---

## 1. Kết Quả Thực Nghiệm

### Lần đo A — Pool mặc định của Prisma (Single instance)
- **HTTP `201 Created`:** 10
- **HTTP `400 Bad Request`:** 90 *(chưa trả chuẩn `409 Conflict`)*
- **HTTP `500`:** 0
- **Tồn kho sau test:** `0` (`OrderItem` count = `10`, tổng bán = `10`)
- **Độ trễ (`http_req_duration`):** `avg = 1.02s`, `med = 1.13s`, `p(95) = 1.28s`, `max = 1.35s`
- **Throughput (RPS):** `69.61 req/s`

### Lần đo B — Tải đồng thời cao (`connection_limit=50&pool_timeout=30`)
- **HTTP `201 Created`:** **4** *(chỉ bán được 4/10 sản phẩm — mất 60% doanh thu Flash Sale!)*
- **HTTP `400 Bad Request`:** **96** *(bị phân loại sai từ lỗi Deadlock `P2034`)*
- **HTTP `409 Conflict`:** **0**
- **Tồn kho sau test trong MySQL:** **`6`** *(còn 6 cái chưa bán được dù có 100 người mua!)*
- **Độ trễ (`http_req_duration`):** `avg = 1.33s`, `med = 1.35s`, `p(95) = 1.62s`, `max = 1.67s`
- **Throughput (RPS):** `54.27 req/s`

---

## 2. Nguyên Nhân Gốc Rễ Phát Hiện Được (Root Cause Analysis)

1. **Bão Deadlock InnoDB (`Prisma P2034: Transaction failed due to a write conflict or a deadlock`):**
   - Trong `backend/src/controllers/order.controller.ts` (dòng 150–194), `$transaction` gọi `tx.order.create({ items: { create: [...] } })` **TRƯỚC** khi gọi `tx.product.update(...)`.
   - Do `OrderItem.productId` có khóa ngoại (Foreign Key) trỏ sang `Product.id`, MySQL InnoDB tự cấp **Shared Lock (`S-lock`)** trên dòng `Product` cho hàng loạt transaction cùng lúc.
   - Khi các transaction này đồng loạt gọi `tx.product.update()` để nâng cấp `S-lock -> X-lock` trên cùng 1 dòng `Product`, MySQL InnoDB lập tức rơi vào **Deadlock vòng** và rollback **96/100 transaction** (kết quả chỉ bán được 4/10 cái, tồn kho kẹt ở 6).
2. **Race condition TOCTOU & sai mã trạng thái HTTP:**
   - Code cũ đọc `tx.product.findUnique()` (non-locking snapshot read) rồi mới `tx.product.update()`, đồng thời không dùng Atomic Conditional Update (`stock >= quantity`) và trả về `400` thay vì `409 Conflict`.
   - Ngoài ra, `if (errorMsg.includes('OUT_OF_STOCK:'))` khớp nhầm vào chính đoạn code snippet nằm trong stack trace của `PrismaClientKnownRequestError (P2034)`, che giấu 96 lỗi deadlock thành HTTP `400`.
3. **Không có Idempotency-Key & Rate Limiter chỉ nằm trong RAM 1 process:**
   - Gửi đúp request tạo đơn hoặc IPN thanh toán sẽ tạo nhiều đơn/email trùng.
   - `express-rate-limit` cục bộ sẽ bị nhân đôi ngưỡng khi scale lên 2 backend ở Phase 1.

---

## 3. Mục Tiêu Sau Nâng Cấp (Phase 2 & Phase 5)
- Đảo thứ tự trong `$transaction`: thực hiện **Atomic Conditional Update (`stock >= quantity`)** theo **Canonical Lock Ordering** TRƯỚC khi `tx.order.create()` $\rightarrow$ lấy thẳng `X-lock` ngay từ đầu, triệt tiêu 100% Deadlock `P2034` và Overselling.
- Đạt **đúng 10 đơn `201 Created`**, **90 đơn `409 Conflict`**, **0 Deadlock**, **tồn kho = `0`** ngay cả khi chạy song song 2 backend qua Nginx.
