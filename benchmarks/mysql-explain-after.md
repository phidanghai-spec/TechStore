# Phase 3 — MySQL `EXPLAIN ANALYZE` (SAU Tối Ưu)

- **Tập dữ liệu:** `60,001` bản ghi trong bảng `Product`.
- **Thay đổi đã áp dụng:**
  - Composite Indexes trên `Product`:
    - `Product_isVisible_createdAt_id_idx (isVisible, createdAt DESC, id DESC)`
    - `Product_isVisible_categoryId_createdAt_id_idx (isVisible, categoryId, createdAt DESC, id DESC)`
    - `Product_isVisible_brand_salePrice_createdAt_idx (isVisible, brand, salePrice, createdAt DESC)`
    - `Product_isVisible_salePrice_id_idx (isVisible, salePrice, id)`
  - FULLTEXT Index: `Product_name_brand_tags_searchNormalized_idx (name, brand, tags, searchNormalized)`
  - Chuyển `GET /api/products` sang truy vấn SQL trực tiếp + hỗ trợ **Cursor-based (Keyset) Pagination** (`?cursor=<base64(createdAt, id)>`) thay vì kéo 60.001 dòng về RAM.
  - Thay thế tìm kiếm gợi ý `GET /api/products/suggestions` bằng **DSA `PrefixTrie` + `MinHeap` Top-K** ($O(|P| + M \log K)$).

---

## 1. MySQL `EXPLAIN ANALYZE` Sau Tối Ưu

### Query 1 — Lọc `isVisible + brand + salePrice` + `ORDER BY createdAt DESC LIMIT 20`
```text
-> Limit: 20 row(s)  (cost=4785 rows=20) (actual time=0.286..3.35 rows=20 loops=1)
    -> Filter: ((Product.brand = 'Apple') and (Product.salePrice between 10000000 and 30000000))  (cost=4785 rows=627) (actual time=0.285..3.35 rows=20 loops=1)
        -> Index range scan on Product using Product_isVisible_createdAt_id_idx over (isVisible = 1), with index condition: (Product.isVisible = 1)  (cost=4785 rows=29334) (actual time=0.279..3.28 rows=351 loops=1)
```
- **Trước:** `57.1 ms` (quét `6,001` dòng + `Sort` filesort) $\rightarrow$ **Sau:** **`3.35 ms`** (0 sort, quét `351` dòng — nhanh hơn **17x**).

### Query 2 — Phân trang sâu (~45.000 dòng) bằng Keyset Cursor (`(createdAt, id)`)
```text
-> Limit: 20 row(s)  (cost=17816 rows=20) (actual time=0.287..0.296 rows=20 loops=1)
    -> Index range scan on Product using Product_isVisible_createdAt_id_idx over (isVisible = 1 AND createdAt = '2026-12-04 12:00:00.000' AND 'zzzz' < id) OR (isVisible = 1 AND '2026-12-04 12:00:00.000' < createdAt)  (actual time=0.287..0.293 rows=20 loops=1)
```
- **Trước (`OFFSET 45000`):** `234 ms` (quét `60,001` dòng + `Sort` `45,020` dòng) $\rightarrow$ **Sau (Keyset Cursor):** **`0.296 ms`** (chỉ đọc đúng **20 dòng**, 0 sort — nhanh hơn **790x**!).

### Query 3 — Tìm kiếm từ khóa bằng `FULLTEXT` Index
```text
-> Limit: 20 row(s)  (cost=1.1 rows=1) (actual time=0.99..1.09 rows=20 loops=1)
    -> Filter: (match Product.`name`,Product.brand,Product.tags,Product.searchNormalized against ('+Apple +Pro' in boolean mode))  (cost=1.1 rows=1) (actual time=0.99..1.09 rows=20 loops=1)
        -> Full-text index search on Product using Product_name_brand_tags_searchNormalized_idx (name='+Apple +Pro')  (cost=1.1 rows=1) (actual time=0.989..1.09 rows=20 loops=1)
```
- **Trước (`LIKE '%Pro Max%'`):** `74.3 ms` (quét `24,126` dòng) $\rightarrow$ **Sau (`FULLTEXT`):** **`1.09 ms`** (đọc đúng **20 dòng** — nhanh hơn **68x**).
