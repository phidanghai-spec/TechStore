# TechStore.vn

> A full-stack e-commerce platform for electronics — built as a graduation project, covering the complete shopping lifecycle from product browsing to order tracking and warranty management.

[![Live Demo](https://img.shields.io/badge/Live_Demo-frontend--ruby--phi--14.vercel.app-000000?logo=vercel&logoColor=white)](https://frontend-ruby-phi-14.vercel.app/)

![Next.js](https://img.shields.io/badge/Next.js-16.2-black?logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.19-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5.14-2D3748?logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-4.7-010101?logo=socket.io&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-yellow.svg)

---

## 🏗️ Production Architecture, DSA & Quick Start (1-Command Docker)

TechStore.vn has been upgraded for high-concurrency production workloads with horizontal scaling (**Nginx Round-Robin + 2x Backend + Redis 7 + MySQL 8.0**), **Atomic Concurrency Control + Redis Idempotency**, **MySQL Composite/FULLTEXT Indexes + Keyset Pagination**, **L1 LRU + L2 Redis Cache-Aside**, **Sliding Window Lua Rate Limiting**, and **PrefixTrie + MinHeap Top-K Autocomplete**.

- 📐 **System Design, Mermaid Diagram, Before/After Benchmarks & Trade-offs:** see **[ARCHITECTURE.md](./ARCHITECTURE.md)**
- 📊 **Raw Benchmark Reports:** [benchmarks/baseline.md](./benchmarks/baseline.md) · [benchmarks/after.md](./benchmarks/after.md)

### Quick Start with Docker (Single Command)

```bash
git clone https://github.com/phidanghai-spec/TechStore.git
cd TechStore
docker compose up -d --build
```

- **Frontend:** http://localhost:3000
- **API Gateway (Nginx Load Balancer → `backend-1` & `backend-2`):** http://localhost:5000/api/health
- **Adminer (MySQL UI):** http://localhost:8080

---

## 📸 Demo

<!-- ============================================================
  SCREENSHOT GUIDE — Replace placeholders with real images.
  Create the folder  docs/screenshots/  in this repo, then add:

  1. homepage.png
     Full homepage: hero banner slider (3 slides), "Hot Products" section,
     "Best Sellers" section, flash-sale countdown timer,
     recently-viewed row, warranty lookup widget at the bottom.

  2. shop.png
     /shop page: sidebar filters (category, brand, price range,
     RAM/Storage), product grid with HOT/BEST_SELLER badges, pagination.

  3. product-detail.png
     A single product page: image, price + discount %, specs table,
     Reviews & Q&A tabs, Add-to-cart button, related products row.

  4. checkout.png
     /checkout: order summary, payment method selector
     (COD / MoMo / VNPay), coupon input, rank-discount line item.

  5. momo-mock.png
     MoMo in-app sandbox at /checkout/momo-mock.

  6. account.png
     /account logged-in dashboard: Profile, Orders (with cancel &
     review), Loyalty Points + rank badge, Warranties, Vouchers tabs.

  7. admin-dashboard.png
     /admin dashboard: revenue chart (Recharts), order-status counts,
     COD vs. online split, date-range filter.

  8. admin-products.png
     Admin Products tab: product table, stock indicator,
     Create/Edit form.

  9. admin-chat.png
     Admin Chat tab: real-time support inbox (Socket.io messages).

  10. chat-widget.png
      ChatWidget bubble open (bottom-right): TechBot AI response +
      "Tư vấn viên" (live agent) tab visible.
  ============================================================ -->

![Homepage](./docs/screenshots/homepage.png)
*Homepage — hero banner, hot products, flash-sale countdown*

![Shop Page](./docs/screenshots/shop.png)
*Shop — filter sidebar, product grid with status badges*

![Checkout](./docs/screenshots/checkout.png)
*Checkout — multi-payment methods, coupon, rank discount*

![Admin Dashboard](./docs/screenshots/admin-dashboard.png)
*Admin — revenue chart, order status breakdown*

---

## ✨ Features

### Customer-facing

- **Product catalogue** — browse by category, brand, price range, RAM, storage; full-text search with Vietnamese accent normalization; server-side pagination (12 products/page).
- **Product detail** — discount percentage display, related products by category, recently-viewed history (localStorage), image fallback validation.
- **Reviews & Q&A** — star-rating reviews (1–5) and Q&A submission; only verified purchasers can leave a review.
- **Shopping cart** — persistent cart via `localStorage`; supports multiple items and quantity adjustment.
- **Checkout** — guest checkout (no account required) and authenticated checkout; coupon code redemption; automatic member-rank discount (Gold 2 %, Platinum 5 %).
- **Payment** — COD, MoMo (in-app mock sandbox at `/checkout/momo-mock`), VNPay (in-app mock sandbox at `/checkout/vnpay-mock`); order-confirmation email sent via Nodemailer on successful payment.
- **Order tracking** — public tracking page (`/tra-cuu-don-hang`); authenticated users see full order history with date-range filter; self-service cancellation with reason.
- **Warranty lookup** — public widget on homepage: search by phone number or warranty code; personal warranty list in account dashboard.
- **Loyalty programme** — Silver / Gold / Platinum ranks based on accumulated points; rank badge shown in account and applied automatically at checkout.
- **Vouchers** — view and copy eligible coupon codes from the account dashboard.
- **AI Chatbot (TechBot)** — RAG-style chatbot powered by Anthropic Claude; queries the live product database to return accurate pricing and specs; includes context-aware follow-up question suggestions.
- **Live support chat** — real-time customer ↔ admin messaging via Socket.io; guest users are auto-provisioned as temporary accounts; admin receives a push notification on new messages.
- **In-app notifications** — notification bell for order-status changes and other system events.
- **Facebook OAuth** — social sign-in via Facebook (OAuth 2.0).
- **Password reset** — forgot-password email with a secure reset link (Gmail SMTP via Nodemailer).

### Admin panel (`/admin`)

- **Dashboard** — total revenue, COD vs. online payment split, order-status breakdown, filterable daily revenue chart (Recharts), date-range filter.
- **Product management** — create, edit, soft-delete products; auto-slug generation; visibility toggle; status labels (HOT / BEST_SELLER / NORMAL).
- **Inventory** — stock-in (import) and manual stock-out with a full `StockMovement` audit log; filter by date, type, and product.
- **Order management** — view all orders; update status (PENDING → APPROVED → SHIPPING → DELIVERED); assign delivery staff; cancel with reason.
- **User management** — view all users; create users; reset passwords; lock / unlock accounts.
- **Coupon management** — create percentage or fixed-amount coupons with expiry date, minimum order value, usage cap, and target member rank; toggle active/inactive; delete.
- **Q&A moderation** — answer customer questions; delete Q&As.
- **Review moderation** — toggle review approval/visibility.
- **Warranty management** — view all warranties; update repair status; add notes.
- **Live support inbox** — real-time chat with customers; typing indicators.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16.2, React 19, TypeScript 5, Tailwind CSS 4 |
| **Charts / QR** | Recharts 3.8, qrcode.react 4.2 |
| **Real-time (client)** | Socket.io Client 4.8 |
| **Backend** | Express.js 4.19, TypeScript 5, Node.js ≥ 20 |
| **ORM** | Prisma 5.14 |
| **Database** | MySQL 8.0 — compatible with TiDB Cloud (MySQL wire protocol) |
| **Real-time (server)** | Socket.io 4.7 |
| **Auth** | JWT (`jsonwebtoken 9`), bcrypt, Facebook OAuth |
| **Email** | Nodemailer 6.9 — Gmail SMTP, SSL port 465 |
| **AI** | Anthropic Claude (`@anthropic-ai/sdk`) |
| **Image processing** | Sharp 0.33 |
| **DevOps** | Docker Compose (local dev), Vercel (frontend), Render (backend) |

---

## 🏗️ System Architecture

```mermaid
graph TD
    subgraph "Client Browser"
        A["Next.js 16 Frontend (Vercel)"]
    end

    subgraph "Backend — Render"
        B["Express.js REST API\n/api/* (Port 5000)"]
        C["Socket.io Server\nReal-time chat"]
    end

    subgraph "Data Layer"
        D[("MySQL 8 / TiDB Cloud\nPrisma ORM")]
    end

    subgraph "External Services"
        E["Anthropic Claude API\nTechBot AI"]
        F["MoMo Payment\n(mock sandbox)"]
        G["VNPay Payment\n(mock sandbox)"]
        H["Gmail SMTP\nNodemailer"]
        I["Facebook OAuth 2.0"]
    end

    A -- "HTTPS REST" --> B
    A -- "WebSocket" --> C
    B -- "Prisma Client" --> D
    C -- "Prisma Client" --> D
    B --> E
    B --> F
    B --> G
    B --> H
    B --> I
```

**Request flow:**
1. The browser renders Next.js pages (SSR / SSG) served from Vercel.
2. Client components hit `NEXT_PUBLIC_API_URL` for REST data and `NEXT_PUBLIC_SOCKET_URL` for real-time events.
3. Express routes delegate to controllers that read/write via Prisma to MySQL.
4. Socket.io persists each chat message to the database before broadcasting to the target room.
5. On payment success, the backend dispatches a confirmation email through Nodemailer.

---

## 🚀 Getting Started

### Prerequisites

- Node.js ≥ 20, npm ≥ 9
- MySQL 8.0 **or** Docker + Docker Compose (recommended for local dev)

---

### Option A — Docker Compose *(recommended)*

```bash
# 1. Clone
git clone https://github.com/<your-username>/TechStore.vn.git
cd TechStore.vn

# 2. Spin up everything (MySQL + Adminer + Backend + Frontend)
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Adminer (DB UI) | http://localhost:8080 |

> The `backend` container runs `prisma db push` automatically on startup to sync the schema to the database.

---

### Option B — Manual setup *(two terminals)*

#### Backend

```bash
cd backend

# 1. Copy env template and fill in your values
cp .env.example .env

# 2. Install dependencies
npm install

# 3. Push Prisma schema (creates tables)
npx prisma db push

# 4. (Optional) Load demo data
npm run seed:demo

# 5. Start dev server  →  http://localhost:5000
npm run dev
```

#### Frontend

```bash
cd frontend

# 1. Copy env template
cp .env.example .env.local

# 2. Install dependencies
npm install

# 3. Start dev server  →  http://localhost:3000
npm run dev
```

#### Production build

```bash
# Backend: prisma generate + tsc
cd backend && npm run build

# Frontend: next build
cd frontend && npm run build
```

---

## 📋 Environment Variables

### Backend — `backend/.env`

| Variable | Description |
|---|---|
| `PORT` | Server port (default: `5000`) |
| `NODE_ENV` | `development` or `production` |
| `DATABASE_URL` | MySQL connection string, e.g. `mysql://user:pass@host:3306/techstore` |
| `JWT_SECRET` | Long random string used to sign JWT tokens |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `30d` |
| `EMAIL_HOST` | SMTP host, e.g. `smtp.gmail.com` |
| `EMAIL_PORT` | SMTP port — use `465` (SSL) on Render to avoid blocked ports |
| `EMAIL_USER` | Gmail address for sending order-confirmation emails |
| `EMAIL_PASS` | Gmail App Password (not your regular Gmail password) |
| `FRONTEND_URL` | Deployed frontend origin — used for CORS and payment redirects |
| `ANTHROPIC_API_KEY` | Anthropic API key for TechBot — https://console.anthropic.com |
| `RENDER_URL` | Your Render backend URL — used by the self-ping keep-alive |
| `FACEBOOK_APP_ID` | Facebook App ID for OAuth |
| `FACEBOOK_APP_SECRET` | Facebook App Secret for OAuth |
| `FACEBOOK_CALLBACK_URL` | OAuth callback, e.g. `http://localhost:5000/api/auth/facebook/callback` |

### Frontend — `frontend/.env.local`

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend REST API base URL, e.g. `http://localhost:5000` |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.io server URL (usually same as API URL) |
| `NEXT_PUBLIC_CLIENT_URL` | Frontend base URL — used for SEO sitemap generation |

---

## 🧪 Testing

There are no automated test files (`*.test.ts` / `*.spec.ts`) in this repository at the current stage.
Manual verification uses the seed scripts and a dedicated email test helper:

```bash
cd backend

# Load demo products, users, and orders for manual end-to-end testing
npm run seed:demo

# Verify SMTP email configuration
npm run test-email
```

---

## 📂 Directory Structure

```
TechStore.vn/
├── frontend/                      # Next.js 16 app (TypeScript)
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx           # Homepage (SSG wrapper)
│   │   │   ├── HomeClient.tsx     # Homepage interactive client component
│   │   │   ├── shop/              # Product listing with filters
│   │   │   ├── san-pham/[slug]/   # Product detail page (SSR)
│   │   │   ├── cart/              # Shopping cart
│   │   │   ├── checkout/          # Checkout + MoMo/VNPay mock pages
│   │   │   ├── account/           # Login, register, user dashboard
│   │   │   ├── admin/             # Admin dashboard (single-page)
│   │   │   ├── tra-cuu-don-hang/  # Public order tracking
│   │   │   └── reset-password/    # Password reset
│   │   ├── components/
│   │   │   ├── Header.tsx         # Nav bar — cart badge, search
│   │   │   ├── Footer.tsx
│   │   │   ├── ChatWidget.tsx     # Floating chat bubble (AI + live)
│   │   │   ├── ProductCard.tsx    # Product grid card
│   │   │   └── RevenueChart.tsx   # Recharts wrapper (admin)
│   │   └── utils/image.ts         # Product image URL validation
│   ├── Dockerfile
│   └── package.json
│
├── backend/                       # Express.js API (TypeScript)
│   ├── src/
│   │   ├── index.ts               # Entry point — routes registration
│   │   ├── controllers/           # 12 controllers
│   │   ├── routes/                # 12 Express route files
│   │   ├── middleware/            # JWT auth middleware
│   │   └── services/
│   │       ├── socket.service.ts  # Socket.io rooms & message handling
│   │       ├── mail.service.ts    # Nodemailer email dispatch
│   │       ├── momo.service.ts    # MoMo payment integration
│   │       ├── vnpay.service.ts   # VNPay payment integration
│   │       └── prisma.service.ts  # Singleton Prisma client
│   ├── prisma/
│   │   ├── schema.prisma          # 13 models (User, Product, Order …)
│   │   ├── seed.ts
│   │   └── seed-demo.ts
│   ├── Dockerfile
│   └── package.json
│
├── docs/screenshots/              # ← Drop your demo screenshots here
├── docker-compose.yml             # MySQL + Adminer + Backend + Frontend
└── README.md
```

---

## 🌐 Deployment

| Component | Platform | URL / Notes |
|---|---|---|
| Frontend | [Vercel](https://vercel.com) | **[https://frontend-ruby-phi-14.vercel.app](https://frontend-ruby-phi-14.vercel.app/)** — Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` in Vercel environment settings |
| Backend | [Render](https://render.com) | Free tier — sleeps after inactivity; a self-ping runs every 14 min in production to reduce cold-start delays |
| Database | TiDB Cloud / MySQL 8.0 host | Set `DATABASE_URL` in Render environment settings |

> **⚠️ Cold-start notice:** The backend on Render's free tier may take up to 60 s to respond after a period of inactivity. If the live demo loads slowly on first visit, wait ~60 s and refresh.

---

## 👤 Author

**Phi Đặng Hải**
Full-stack Developer — Individual graduation project

- GitHub: [@phidanghai](https://github.com/phidanghai)

---

## 📄 License

MIT © 2026 [Phi Đặng Hải](https://github.com/phidanghai)
