# Kế Hoạch Thực Thi Gói B — Dọn Code Slop & Tách Module (TechStore.vn)

> **Cách sử dụng:** Giao **từng Ticket độc lập (Vertical Slice)** bên dưới cho AI Agent thực hiện tuần tự. Mỗi ticket bắt buộc tạo nhánh Git riêng, chạy kiểm chứng (`typecheck`, `lint`, `build`, `test:e2e`) đạt 100% PASS rồi mới commit và chuyển sang ticket tiếp theo.

---

## Quy Tắc Chung Cho Mọi Ticket
1. Đọc `CLAUDE.md` trước khi bắt đầu.
2. Tạo nhánh đúng tên ghi trong từng Ticket (không sửa trực tiếp trên `main`).
3. **Không làm thay đổi hành vi nghiệp vụ hiện có** (pure refactor / type safety).
4. **Không thêm comment biện minh** hay `@ts-ignore` / `eslint-disable`.
5. Kết thúc mỗi ticket phải chạy đầy đủ lệnh kiểm chứng trong mục **Verify**.

---

## Ticket B1 — Chuẩn hóa Logger & Xóa `console.log` ở Backend
- **Nhánh:** `refactor/b1-backend-logger`
- **Phạm vi:**
  - Tạo utility `backend/src/utils/logger.ts` (nhẹ gọn, phân mức `info`, `warn`, `error`, tắt log debug khi `NODE_ENV=production`).
  - Thay toàn bộ `console.log` trong `backend/src/controllers/` và `backend/src/services/` (ưu tiên `payment.controller.ts` — 9 chỗ, `ai.controller.ts` — 3 chỗ và các controller còn lại; **giữ nguyên** `prisma/seed.ts` vì là CLI script).
- **Tiêu chí hoàn thành (DoD):**
  - `0` lệnh `console.log` trong `backend/src/`.
- **Verify:**
  ```bash
  cd backend && npm run typecheck && npm run build
  ```

---

## Ticket B2 — Xóa sạch `: any` / `as any` ở Backend & Bật ESLint Backend
- **Nhánh:** `refactor/b2-backend-strict-types`
- **Phạm vi:**
  - Định nghĩa các interface/type chuẩn cho `AuthRequest`, Prisma error guards (`Prisma.PrismaClientKnownRequestError`), và DTO payload trong `backend/src/types/`.
  - Xóa toàn bộ `: any` / `as any` trong `backend/src/controllers/` (tập trung: `admin.controller.ts` 19 chỗ, `payment.controller.ts` 7 chỗ, `order.controller.ts` 7 chỗ, `ai.controller.ts` 5 chỗ và các file còn lại).
  - Bổ sung script `lint` với ESLint (`@typescript-eslint/no-explicit-any: "error"`, `no-console: "error"`) cho `backend/package.json` và thêm vào `.github/workflows/deploy.yml`.
- **Tiêu chí hoàn thành (DoD):**
  - `0` chỗ dùng `any` trong `backend/src/`.
  - `npm run lint` & `npm run typecheck` & `npm run build` đều PASS.
- **Verify:**
  ```bash
  cd backend && npm run lint && npm run typecheck && npm run build
  ```

---

## Ticket B3 — Tách "God File" `backend/src/controllers/admin.controller.ts` (1.011 dòng)
- **Nhánh:** `refactor/b3-split-admin-controller`
- **Phạm vi:**
  - Tách `backend/src/controllers/admin.controller.ts` thành các module chuyên biệt (mỗi file $\le 250$ dòng):
    - `admin-dashboard.controller.ts` (thống kê, biểu đồ doanh thu)
    - `admin-order.controller.ts` (duyệt/cập nhật/hủy đơn hàng)
    - `admin-product.controller.ts` (CRUD sản phẩm, tồn kho)
    - `admin-user.controller.ts` (quản lý khách hàng, phân quyền, hạng thành viên)
  - Giữ nguyên toàn bộ route paths và response JSON contracts trong `backend/src/routes/admin.routes.ts`.
- **Tiêu chí hoàn thành (DoD):**
  - Không còn file controller nào vượt quá 300 dòng.
  - Không gãy bất kỳ API contract nào.
- **Verify:**
  ```bash
  cd backend && npm run lint && npm run typecheck && npm run build
  ```

---

## Ticket B4 — Tách "God File" `frontend/src/app/admin/page.tsx` (2.286 dòng) & Xóa `any`
- **Nhánh:** `refactor/b4-split-admin-page`
- **Phạm vi:**
  - Tách `frontend/src/app/admin/page.tsx` thành các component con trong `frontend/src/components/admin/`:
    - `AdminStatsTab.tsx` (tổng quan & biểu đồ Recharts)
    - `AdminOrdersTab.tsx` (bảng đơn hàng & modal chi tiết)
    - `AdminProductsTab.tsx` (bảng sản phẩm & form tạo/sửa)
    - `AdminUsersTab.tsx` (quản lý người dùng)
    - `AdminCouponsOrWarrantyTab.tsx` (các tab phụ nếu có)
  - Thay toàn bộ `15` chỗ dùng `any` bằng interface chuẩn trong `frontend/src/types/admin.ts`.
  - Rà soát 4 `useEffect` — chuyển các state tính toán được (derived state) ra khỏi `useEffect`.
- **Tiêu chí hoàn thành (DoD):**
  - `frontend/src/app/admin/page.tsx` còn $\le 250$ dòng (chỉ làm shell điều hướng tab).
  - `0` chỗ dùng `any` trong module admin.
- **Verify:**
  ```bash
  cd frontend && npm run typecheck && npm run lint && npm run build && npm run test:e2e
  ```

---

## Ticket B5 — Tách "God File" `frontend/src/app/account/page.tsx` (1.442 dòng) & Khóa CI Lint
- **Nhánh:** `refactor/b5-split-account-page`
- **Phạm vi:**
  - Tách `frontend/src/app/account/page.tsx` thành các component trong `frontend/src/components/account/`:
    - `AccountProfileTab.tsx`
    - `AccountOrdersTab.tsx`
    - `AccountWarrantyTab.tsx`
    - `AccountSecurityTab.tsx`
  - Dọn nốt các `any` còn lại trên toàn `frontend/src/`.
  - Thêm bước `npm run lint` vào job `build-frontend` trong `.github/workflows/deploy.yml` để khóa vĩnh viễn không cho `any` / `console.log` quay trở lại.
- **Tiêu chí hoàn thành (DoD):**
  - `frontend/src/app/account/page.tsx` còn $\le 250$ dòng.
  - Toàn bộ Frontend pass `typecheck` + `lint` + `build` + `Playwright E2E`.
- **Verify:**
  ```bash
  cd frontend && npm run typecheck && npm run lint && npm run build && npm run test:e2e
  ```

---

## Ticket B6 — Thêm Smoke Unit Tests cho Backend Core Logic (Order, Payment, Auth)
- **Nhánh:** `test/b6-backend-unit-tests`
- **Phạm vi:**
  - Cài `vitest` vào `backend/package.json` (`"test": "vitest run"`).
  - Viết unit test theo chuẩn TDD cho các hàm nghiệp vụ cốt lõi (tính tổng tiền đơn hàng, kiểm tra tồn kho, xác thực chữ ký VNPay, phân quyền Admin/Customer).
  - Thêm bước `npm test` vào job `build-backend` trong `.github/workflows/deploy.yml`.
- **Verify:**
  ```bash
  cd backend && npm test && npm run typecheck && npm run build
  ```
