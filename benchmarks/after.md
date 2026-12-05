# Phase 5 — Final Benchmark Report (Sau Nâng Cấp Production + DSA)

- **Ngày đo:** 2026-12-05
- **Nhánh:** `feat/production-upgrade`
- **Kiến trúc đo:** Nginx (`localhost:5000`) Round-Robin $\rightarrow$ `backend-1` & `backend-2` (Node.js 20, L1 `LRUCache`, `PrefixTrie` + `MinHeap`) $\leftrightarrow$ Redis 7 (Cache-Aside, Lua ZSET Sliding Window, Idempotency, Socket.io & Cache Pub/Sub) + MySQL 8.0 (`60,001` sản phẩm, Composite B+Tree & FULLTEXT Indexes).

---

## 1. Kịch bản 1 — Flash Sale 100 VU mua 1 sản phẩm chỉ còn 10 cái (`k6-flash-sale.js`)

| Chỉ số | Trước tối ưu (`baseline.md`, `pool=50`) | Sau nâng cấp (2x Backend + Nginx + Atomic Update) | Cải thiện |
| :--- | :---: | :---: | :--- |
| **HTTP `201 Created` (Thành công)** | `4` *(mất 60% doanh thu)* | **`10`** *(chính xác 100%)* | Triệt tiêu hoàn toàn lỗi kẹt hàng |
| **HTTP `409 Conflict` (Hết hàng)** | `0` *(96 lỗi bị sai mã `400`)* | **`90`** *(đúng chuẩn HTTP)* | Đúng ngữ nghĩa REST |
| **InnoDB Deadlock (`P2034`)** | `96` | **`0`** | Triệt tiêu 100% |
| **Tồn kho sau test (`stock`)** | `6` *(lệch tồn kho)* | **`0`** (`total_sold = 10`) | Toàn vẹn tuyệt đối |
| **Latency `p(95)`** | `1.62 s` | **`1.01 s`** (`201` p95 = **`644.87 ms`**) | Nhanh hơn **38%** (`201` nhanh hơn **60%**) |
| **Throughput (RPS)** | `54.27 req/s` | **`91.32 req/s`** | Tăng **+68%** |

- **Kiểm chứng `Idempotency-Key` (5 request cùng key qua 2 node):** Request 1 (`backend-1`) trả `201 Created`; Requests 2–5 luân phiên `backend-2`/`backend-1` đều trả `201` kèm header `X-Idempotent-Replay: true`; MySQL ghi nhận **đúng 1 đơn hàng** (`stock` giảm đúng `1`).

---

## 2. Kịch bản 2 — Tải Đọc Cao 50 VU × 10s trên 60.001 sản phẩm (`k6-read-catalog.js`)

- **Tổng số request:** `1,314` requests trong `10.6s` (**`123.98 req/s`**)
- **Tỉ lệ thành công (`checks_succeeded`):** **`100.00%`** (`1,314 / 1,314`, `0.00%` lỗi)

| Endpoint | Trước tối ưu (1 request đơn trên 60k dòng) | Sau nâng cấp (50 VU đồng thời / `min` $\rightarrow$ `med`) | Cải thiện |
| :--- | :---: | :---: | :--- |
| `GET /api/products/:slug` (L1 LRU + L2 Redis) | Truy vấn MySQL + JOIN reviews/qnas mỗi lần | **`9.41 ms`** (min) / **`153.59 ms`** (med dưới 50 VU) | `X-Cache: HIT` xuyên 2 node, không chạm MySQL |
| `GET /api/products?cursor=...` (~45k dòng sâu) | **`9,789 ms`** (kéo 60k dòng lên RAM) | **`82.13 ms`** (min) / `EXPLAIN ANALYZE = 0.296 ms` | Nhanh hơn **> 119x** (SQL nhanh hơn **790x**) |
| `GET /api/products/suggestions?q=apple` | **`6,124 ms`** (quét 60k dòng + NFD) | **`3.27 ms`** (min) / `25 ms` (warm 1 req) | Nhanh hơn **~245x–1,870x** nhờ `PrefixTrie + MinHeap` |

---

## 3. Kiểm chứng Caching, Invalidation & Distributed Rate Limiting (Phase 4)
- **Cache-Aside xuyên node:** Request 1 (`backend-2`) $\rightarrow$ `X-Cache: MISS` (`20000000`); Request 2 (`backend-1`) $\rightarrow$ `X-Cache: HIT` (`20000000`).
- **Cache Invalidation tức thì:** Admin gọi `PUT /api/admin/products/:id` đổi giá thành `18888000` $\rightarrow$ Request kế tiếp (`backend-1`) trả `X-Cache: MISS` và ra ngay giá mới **`18888000`**; Request tiếp theo (`backend-2`) trả `X-Cache: HIT` (`18888000`).
- **Sliding Window Lua Rate Limiter (`POST /api/auth/login`, ngưỡng 5 req / 15 phút):** 5 request đầu phân tán đều sang `backend-2` và `backend-1` (`Remaining: 4 → 0`); request thứ 6 rơi vào `backend-1` bị chặn ngay lập tức với **`429 Too Many Requests`** (`Retry-After: 900`).
