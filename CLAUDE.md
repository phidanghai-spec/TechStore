# TechStore.vn — Agent Context & Guardrails (<= 150 lines)

> **Progressive Disclosure Rule:** File này là mục lục điều hướng và rào chắn cốt lõi. Không nhồi chi tiết triển khai vào đây; tách tài liệu chuyên sâu vào `docs/` và trỏ link ở Mục 6.

## 1. Overview
- **Sản phẩm:** TechStore.vn — Nền tảng thương mại điện tử bán linh kiện/thiết bị công nghệ (khách hàng mua sắm, giỏ hàng, thanh toán VNPay/QR, theo dõi đơn hàng, bảo hành, chatbot AI, thông báo realtime; Admin quản lý đơn hàng, sản phẩm, doanh thu, người dùng).
- **Trạng thái:** Production / Demo-ready (`Vercel` Frontend + `Render` Backend + `MySQL` Prisma).

## 2. Tech Stack
- **Frontend (`frontend/`):** Next.js 16.2 · React 19 · TypeScript 5 (strict) · Tailwind CSS v4 · Socket.io-client · Recharts · Playwright E2E.
- **Backend (`backend/`):** Node.js 20 · Express 4 · TypeScript 5 (strict) · Prisma 5 (MySQL) · Socket.io · JWT Auth · Nodemailer · Anthropic/Gemini SDK.
- **Infra & CI:** Docker Compose · GitHub Actions (`.github/workflows/deploy.yml`).

## 3. Dev & Verification Commands
### Backend (`cd backend`)
- `npm run dev` — Chạy dev server (`nodemon src/index.ts`)
- `npm run typecheck` — Kiểm tra kiểu TypeScript (`tsc --noEmit`)
- `npm run build` — `prisma generate && tsc`
- `npm run seed` / `npm run seed:demo` — Seed dữ liệu mẫu

### Frontend (`cd frontend`)
- `npm run dev` — Chạy Next.js dev server
- `npm run typecheck` — Kiểm tra kiểu TypeScript (`tsc --noEmit`)
- `npm run lint` — Chạy ESLint (`eslint`)
- `npm run build` — Production build
- `npm run test:e2e` — Chạy Playwright E2E (`frontend/e2e/tests/`)

## 4. Core Logic & Architecture Boundaries
- **Backend layering (`backend/src/`):** `routes/` (khai báo endpoint + middleware) $\rightarrow$ `controllers/` (xử lý request/response) $\rightarrow$ `services/` (logic nghiệp vụ, email, socket, AI) $\rightarrow$ Prisma Client.
- **Security invariants:**
  - Không fallback secret cho JWT; luôn đọc từ biến môi trường.
  - Bắt buộc qua `express-rate-limit` và strict CORS origin check.
  - Mọi thanh toán/đơn hàng phải đảm bảo tính nhất quán tồn kho và phát sự kiện realtime qua Socket.io.
- **Frontend boundaries (`frontend/src/`):** Tách UI components (`components/`) khỏi data fetching & API client (`lib/`). Không để page phình to quá 400 dòng.

## 5. Key Constraints & Git Rules (Bắt Buộc Tuân Thủ)
1. **Branch-per-Task:** Luôn tạo nhánh riêng (`feature/<name>`, `fix/<name>`, `refactor/<name>`, `chore/<name>`) trước khi sửa code. Không commit trực tiếp lên `main`.
2. **Plan First (No Assumptions):** Nếu yêu cầu có điểm mâu thuẫn hoặc mơ hồ, hỏi lại và chốt Plan trước khi viết code.
3. **Deterministic Guardrails:** Mọi PR/commit phải pass `npm run typecheck` (cả `backend` & `frontend`) và `npm run build`.
4. **Zero Slop Rules:**
   - Không thêm `: any` / `as any` mới trong code mới.
   - Không để lại `console.log` trong production code.
   - Không viết comment dài để biện minh cho bản vá tạm (workaround) — sửa tận gốc (root cause).
   - Không dùng `eslint-disable` hoặc `@ts-ignore` trừ khi được duyệt rõ ràng.
5. **Visual Verification:** Mọi thay đổi UI bắt buộc phải kiểm chứng bằng Playwright (`npm run test:e2e`) hoặc mở trình duyệt kiểm tra thực tế.
6. **Commit Format:** Dùng Conventional Commits (`feat(...)`, `fix(...)`, `refactor(...)`, `chore(...)`, `docs(...)`).

## 6. Additional Documentation Index (Đọc Theo Nhu Cầu)
- Kiến trúc Production, DSA & Trade-offs: `ARCHITECTURE.md`
- Đặc tả nâng cấp 6 Phase (Progressive Disclosure): `docs/DSA_PRODUCTION_UPGRADE_BLUEPRINT.md`
- Báo cáo Benchmark Trước/Sau (`k6` & `EXPLAIN ANALYZE`): `benchmarks/baseline.md`, `benchmarks/after.md`
- Kiến trúc & Sơ đồ hệ thống: `docs/HE_THONG_KIEN_TRUC_DIAGRAMS.md`
- Kịch bản Demo sản phẩm: `docs/DEMO_SCRIPT.md` và `KichBan_Demo_TechStore.md`
- Hướng dẫn triển khai Cloud: `docs/DEPLOY_GUIDE.md`
- Kế hoạch Refactor Gói B (chia lát cắt): `docs/GOI_B_REFACTOR_PLAN.md`
- Báo cáo hiệu năng Lighthouse: `docs/lighthouse.report.html`
- Prisma Schema (nguồn chuẩn DB): `backend/prisma/schema.prisma`
- Hooks & Rules tự động: `.claude/hooks/`, `.claude/rules/`
