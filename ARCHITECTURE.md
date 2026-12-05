# TechStore.vn — Kiến Trúc Hệ Thống & Tối Ưu DSA Production

Tài liệu này mô tả kiến trúc phân tán, các cấu trúc dữ liệu & giải thuật (DSA) được tích hợp trực tiếp vào hệ thống, kết quả benchmark định lượng **Trước vs Sau**, và các đánh đổi kỹ thuật (*trade-offs*) của dự án **TechStore.vn**.

---

## 1. Sơ Đồ Kiến Trúc Tổng Thể

```mermaid
flowchart TD
    Client["Client (Next.js Frontend / k6 Load Tester)"] -->|"HTTP & WebSocket (Port 5000)"| Nginx["Nginx 1.27 Reverse Proxy\n(Round-Robin + WS Upgrade)"]

    Nginx --> B1["backend-1 (Node.js 20)\nL1 LRUCache + PrefixTrie + MinHeap"]
    Nginx --> B2["backend-2 (Node.js 20)\nL1 LRUCache + PrefixTrie + MinHeap"]

    B1 <-->|"Cache-Aside / Idempotency (24h)\nLua ZSET Rate Limit / Socket & Cache PubSub"| Redis[("Redis 7\n(AOF + allkeys-lru)")]
    B2 <-->|"Cache-Aside / Idempotency (24h)\nLua ZSET Rate Limit / Socket & Cache PubSub"| Redis

    B1 -->|"Atomic Conditional Update\nCanonical Lock Order\nKeyset B+Tree Seek"| MySQL[("MySQL 8.0 InnoDB\n(Composite & FULLTEXT Indexes)")]
    B2 -->|"Atomic Conditional Update\nCanonical Lock Order\nKeyset B+Tree Seek"| MySQL
```

---

## 2. Bản Đồ DSA Ứng Dụng Trong Production (`backend/src/dsa/`)

| Module DSA | Cấu trúc & Giải thuật | Độ phức tạp | Bài toán thực tế giải quyết |
| :--- | :--- | :---: | :--- |
| [lock-order.ts](backend/src/dsa/lock-order.ts) | HashMap Deduplication + Lexicographical Sort | $O(K \log K)$ | Sắp xếp `productId` tăng dần trước khi khóa dòng InnoDB trong `$transaction`, triệt tiêu Deadlock vòng giữa các đơn hàng nhiều sản phẩm. |
| [cursor.ts](backend/src/dsa/cursor.ts) | Base64URL Tuple Codec `(createdAt, id)` | $O(\log N + K)$ | Keyset / Cursor-based Pagination nhảy thẳng tới lá B+Tree thay vì quét bỏ $N$ bản ghi như `OFFSET`. |
| [trie.ts](backend/src/dsa/trie.ts) + [min-heap.ts](backend/src/dsa/min-heap.ts) | Normalized Prefix Trie + Binary Min-Heap Top-K | $O(\|P\| + M \log K)$ | Gợi ý tìm kiếm tiếng Việt không dấu (`/api/products/suggestions`) chọn Top-5 theo điểm ưu tiên mà không phải quét toàn bảng hay sort toàn mảng. |
| [lru-cache.ts](backend/src/dsa/lru-cache.ts) | HashMap + Doubly Linked List + TTL | $O(1)$ mọi thao tác | Tầng đệm L1 micro-cache kết hợp Singleflight coalescing đứng trước L2 Redis để chống Cache Stampede. |
| [redis-rate-limit.middleware.ts](backend/src/middleware/redis-rate-limit.middleware.ts) | Sliding Window Log bằng Redis ZSET + Lua Script | $O(\log W)$ nguyên tử | Giới hạn tốc độ phân tán chính xác ở biên cửa sổ thời gian trên nhiều backend instance. |

---

## 3. Bảng So Sánh Định Lượng (Trước vs Sau)

Chi tiết log đo thực tế xem tại [benchmarks/baseline.md](benchmarks/baseline.md), [benchmarks/mysql-explain-before.md](benchmarks/mysql-explain-before.md), [benchmarks/mysql-explain-after.md](benchmarks/mysql-explain-after.md) và [benchmarks/after.md](benchmarks/after.md).

| Hạng mục đo | Trước nâng cấp | Sau nâng cấp | Mức cải thiện |
| :--- | :---: | :---: | :--- |
| **Flash Sale 100 VU / 10 tồn kho (`k6`)** | 4 thành công, 96 Deadlock `P2034`, `stock = 6` | **10 `201`, 90 `409`, 0 Deadlock, `stock = 0`** | 100% toàn vẹn dữ liệu |
| **Flash Sale `p(95)` / RPS** | `1.62 s` / `54.27 req/s` | **`1.01 s`** (`201`: `644 ms`) / **`91.32 req/s`** | **-38%** độ trễ, **+68%** RPS |
| **Chống trùng đơn (`5x Idempotency-Key`)** | Tạo 5 đơn trùng | **Đúng 1 đơn DB**, 4 replay (`X-Idempotent-Replay: true`) | An toàn khi mạng retry |
| **MySQL phân trang sâu (~45k dòng)** | `234 ms` (quét `60,001` dòng + filesort) | **`0.296 ms`** (chỉ đọc **20 dòng** qua Composite Index) | Nhanh hơn **790x** |
| **MySQL tìm kiếm từ khóa (60k dòng)** | `74.3 ms` (`LIKE '%...%'`, quét `24,126` dòng) | **`1.09 ms`** (`FULLTEXT` Index, đọc **20 dòng**) | Nhanh hơn **68x** |
| **API Autocomplete (`?q=apple`, 60k dòng)** | `6,124 ms` (1 request) | **`3.27 ms` (min) / `25 ms` (warm)** dưới tải | Nhanh hơn **~245x** |
| **API Chi tiết sản phẩm (`X-Cache`)** | Chạm MySQL + JOIN reviews mỗi request | **`X-Cache: HIT`** xuyên 2 node + Invalidation tức thì | Giảm tải đọc DB |
| **Rate Limit `/api/auth/login` (2 nodes)** | In-memory bị nhân đôi ngưỡng (`5 × 2 = 10`) | **Chặn đúng request #6 (`429`)** nhờ Redis Lua | Đồng nhất toàn cụm |
| **Realtime Socket.io (2 nodes)** | Mất tin nhắn giữa 2 instance | **Đồng bộ 100%** qua `@socket.io/redis-adapter` | Sẵn sàng scale ngang |

---

## 4. Các Đánh Đổi Kỹ Thuật (Trade-offs)

1. **Atomic Conditional Update (`updateMany` + `stock >= qty`) vs `SELECT ... FOR UPDATE`:**
   - *Chọn:* Atomic Conditional Update chạy **trước** `INSERT OrderItem` kết hợp Canonical Lock Ordering.
   - *Đánh đổi:* Giữ khóa X-lock trong thời gian cực ngắn (1 câu `UPDATE` duy nhất), tránh hoàn toàn deadlock nâng cấp `S-lock → X-lock` của khóa ngoại InnoDB; nhược điểm là cần trả về thông báo lỗi tổng quát hơn thay vì biết chính xác số tồn kho còn lại tại đúng micro-giây thất bại.
2. **Cursor-based (Keyset) Pagination vs `OFFSET`:**
   - *Chọn:* Hỗ trợ song song `?cursor=` (Keyset $O(\log N + K)$) và giữ fallback `?page=` ở tầng SQL cho trang cũ.
   - *Đánh đổi:* Keyset giữ độ trễ không đổi ở trang thứ 3.000, nhưng không thể nhảy trực tiếp tới "trang số 47" mà chỉ đi tuần tự Next/Prev (phù hợp Infinite Scroll / Load More của e-commerce).
3. **Two-Tier Cache-Aside (L1 LRU 5s + L2 Redis 5–10m) + Pub/Sub Invalidation vs Write-Through:**
   - *Chọn:* Cache-Aside + Singleflight + Pub/Sub invalidation.
   - *Đánh đổi:* Tối ưu tối đa cho workload đọc nhiều hơn ghi (*read-heavy*) và tránh làm chậm luồng ghi; chấp nhận độ trễ đồng bộ L1 giữa các node cỡ $1\text{–}2\text{ms}$ qua Redis Pub/Sub (và tối đa 5s nếu mất gói Pub/Sub).
4. **Sliding Window Log (Redis ZSET Lua) vs Fixed Window Counter:**
   - *Chọn:* Sliding Window Log trên Redis `ZSET` chạy bằng Lua Script nguyên tử.
   - *Đánh đổi:* Tốn bộ nhớ Redis tỷ lệ với số request trong cửa sổ ($O(W)$ mỗi IP) thay vì $O(1)$ như Fixed Window, nhưng đổi lại loại bỏ hoàn toàn lỗ hổng cho phép gấp đôi tải ở rìa cửa sổ thời gian (*boundary burst*).
5. **In-Memory `PrefixTrie` vs Truy vấn DB trực tiếp cho Autocomplete:**
   - *Chọn:* Lazy-warm `PrefixTrie` + `MinHeap` trên từng backend node.
   - *Đánh đổi:* Tiêu tốn RAM tỷ lệ với số sản phẩm (khoảng vài chục MB cho 60.000 sản phẩm) và mất ~4–5s làm nóng 1 lần duy nhất khi khởi động lạnh, đổi lại mọi thao tác gõ phím sau đó đạt tốc độ mili-giây mà không đánh sập MySQL.
