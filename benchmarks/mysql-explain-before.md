# Phase 3 — MySQL `EXPLAIN ANALYZE` & API Latency (TRƯỚC Tối Ưu)

- **Tập dữ liệu:** `60,001` bản ghi trong bảng `Product` (`backend/prisma/seed-large.ts`).
- **Môi trường:** MySQL 8.0 (`techstore_mysql`), 2x Node.js backend sau Nginx (`http://localhost:5000`).

---

## 1. Độ trễ API thực tế trước tối ưu (60,001 sản phẩm)

| Endpoint | HTTP Status | Thời gian phản hồi | Nguyên nhân gốc |
| :--- | :---: | :---: | :--- |
| `GET /api/products?page=2000&limit=20` | `200` | **`9,789 ms`** | `ProductController.getProducts` gọi `findMany()` **không có `take`/`skip`**, kéo toàn bộ 60.001 sản phẩm + `reviews` lên RAM Node.js rồi mới `.slice()` trong JS ($O(N)$ RAM & CPU). |
| `GET /api/products/suggestions?q=apple` | `200` | **`6,124 ms`** | `ProductController.getSuggestions` kéo 60.001 sản phẩm lên RAM, chạy `removeVietnameseTones()` 5 trường/sản phẩm ($300.000$ lần normalize NFD) mỗi lần gõ phím. |

---

## 2. MySQL `EXPLAIN ANALYZE` trước khi thêm Composite Index & Keyset Pagination

### Query 1 — Lọc `isVisible + brand + salePrice` + `ORDER BY createdAt DESC LIMIT 20 OFFSET 4000`
```text
-> Limit/Offset: 20/4000 row(s)  (cost=904 rows=20) (actual time=57.1..57.1 rows=0 loops=1)
    -> Sort: Product.createdAt DESC, limit input to 4020 row(s) per chunk  (cost=904 rows=10810) (actual time=56.4..57 rows=2969 loops=1)
        -> Filter: ((Product.isVisible = 1) and (Product.salePrice between 10000000 and 30000000))  (cost=904 rows=10810) (actual time=0.329..53.5 rows=2969 loops=1)
            -> Index lookup on Product using Product_brand_idx (brand='Apple')  (cost=904 rows=10810) (actual time=0.323..52.3 rows=6001 loops=1)
```
*Nhận xét:* Quét 6.001 dòng rồi mới `Filter` và `Sort` (filesort) 4.020 dòng trong bộ nhớ (`57.1 ms`).

### Query 2 — Phân trang sâu `ORDER BY createdAt DESC LIMIT 20 OFFSET 45000`
```text
-> Limit/Offset: 20/45000 row(s)  (cost=3858 rows=0) (actual time=234..234 rows=20 loops=1)
    -> Sort: Product.createdAt DESC, limit input to 45020 row(s) per chunk  (cost=3858 rows=30138) (actual time=226..233 rows=45020 loops=1)
        -> Index lookup on Product using Product_isVisible_status_idx (isVisible=1)  (cost=3858 rows=30138) (actual time=0.129..180 rows=60001 loops=1)
```
*Nhận xét:* Quét toàn bộ **60.001 dòng** và thực hiện `Sort` 45.020 dòng rồi vứt bỏ 45.000 dòng đầu (`234 ms`, độ phức tạp $O(N \log N)$).

### Query 3 — Tìm kiếm `LIKE '%Pro Max%' OR tags LIKE '%apple%'`
```text
-> Limit: 20 row(s)  (cost=1476 rows=20) (actual time=22.8..74.3 rows=20 loops=1)
    -> Filter: ((Product.`name` like '%Pro Max%') or (Product.tags like '%apple%'))  (cost=1476 rows=6325) (actual time=22.8..74.3 rows=20 loops=1)
        -> Index lookup on Product using Product_isVisible_status_idx (isVisible=1)  (cost=1476 rows=30138) (actual time=0.0696..52.2 rows=24126 loops=1)
```
*Nhận xét:* Leading wildcard `%...%` vô hiệu hóa B+Tree, buộc InnoDB quét `24.126` dòng (`74.3 ms`).
