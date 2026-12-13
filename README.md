# EcoTrack — Smart Plastic Consumption & Waste Management Platform

EcoTrack transforms plastic consumption awareness into measurable environmental action across individuals, educational/corporate institutions, and waste management partners.

**Core Workflow:** `Measure → Understand → Reduce → Recycle → Improve`

## Tech Stack & Dual Runtime Architecture

EcoTrack is a `pnpm` monorepo built for **zero-friction Vercel serverless deployment** while also preserving an **optional standalone NestJS backend**:

- **Full-Stack Web & Serverless API (`apps/web`)**: Next.js App Router, React 19, TypeScript, Tailwind CSS, Recharts, Framer Motion, React Hook Form, Zod, Lucide Icons, and built-in **Next.js Route Handlers (`/api/v1/*`)** powered by Prisma, `jose` JWT + `HttpOnly` refresh token rotation, Node `crypto.scrypt` password hashing, Cloudinary object storage, and optional Upstash QStash / Resend.
- **Optional Standalone Backend (`apps/api`)**: NestJS, TypeScript, REST API (`/api/v1`), Swagger/OpenAPI (`/api/docs`), Prisma ORM, Argon2id (with `scrypt$` verification compatibility), JWT + Refresh Token Rotation, and BullMQ on Redis.
- **Database & Infra**: PostgreSQL 16 + PostGIS 3.4 (with portable Haversine fallback on managed PostgreSQL providers without PostGIS), Redis 7 (optional for standalone `apps/api` BullMQ), Docker Compose.
- **Testing**: Jest (backend unit & integration), Vitest/Testing Library (frontend), Playwright (E2E).

## Documentation

- [Deployment Guide (Vercel & Standalone API)](./DEPLOYMENT.md)
- [Architecture](./ARCHITECTURE.md)
- [Database Schema](./DATABASE_SCHEMA.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Implementation Roadmap](./IMPLEMENTATION_ROADMAP.md)

## Quick Start (Local Development)

### Prerequisites
- Node.js 20+ (tested on Node v24)
- `pnpm` 9+
- PostgreSQL 16 + PostGIS (via Docker Desktop or local/WSL2 PostgreSQL; Redis optional for standalone `apps/api`)

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment
Copy `.env.example` and replace placeholder secrets (`AUTH_SECRET`, `DATABASE_URL`, `DIRECT_DATABASE_URL`, and optional `CLOUDINARY_*` / `QSTASH_*` / `RESEND_API_KEY`):
```bash
cp .env.example .env
cp .env.example apps/web/.env.local
# Optional, only needed when running standalone apps/api:
cp .env.example apps/api/.env
```
By default, `NEXT_PUBLIC_API_URL=/api/v1` routes all API requests directly to the built-in Next.js Route Handlers in `apps/web/app/api/v1/*`.

### 3. Start PostgreSQL (PostGIS) & Redis
```bash
docker compose up -d
```

### 4. Run Database Migrations & Seed Demo Data
```bash
pnpm db:migrate
pnpm db:seed
```

### 5. Start Development Servers
**Option A — Next.js Full-Stack (Frontend + Built-in `/api/v1` Route Handlers, matches Vercel):**
```bash
pnpm dev:web
```
- Web App & `/api/v1` API: `http://localhost:3000`
- Health Check: `http://localhost:3000/api/v1/health`

**Option B — Dual Dev Mode (Next.js Web + Standalone NestJS API):**
```bash
pnpm dev
```
- Web App: `http://localhost:3000`
- Standalone NestJS API: `http://localhost:4000/api/v1` (set `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1` in `apps/web/.env.local` to point the frontend to port `4000`)
- Swagger Docs: `http://localhost:4000/api/docs`

## Demo Accounts (Development Only)

All seeded demo data is tagged (`isDemoData = true`) and separate from real user submissions. Always set `ENABLE_DEMO_SEED=false` in production.

| Role | Email | Password |
| :--- | :--- | :--- |
| Student (`USER`) | `student@greenvalley.edu` | `EcoDemo!2026` |
| Institution Admin (`INSTITUTION_ADMIN`) | `admin@greenvalley.edu` | `EcoDemo!2026` |
| Waste Partner (`WASTE_PARTNER`) | `partner@cleanearth.org` | `EcoDemo!2026` |
| Super Admin (`SUPER_ADMIN`) | `superadmin@ecotrack.io` | `EcoDemo!2026` |

## Deployment (Vercel Serverless)

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the complete Production, Preview, and Development guide:
- **Vercel Root Directory**: `apps/web` (or monorepo root with `pnpm --filter @ecotrack/shared build && pnpm --filter @ecotrack/web build`)
- **API Routing**: Leave `NEXT_PUBLIC_API_URL=/api/v1` so all `/api/v1/*` routes execute on Vercel Serverless Functions
- **Database Migrations**: Run `pnpm db:migrate:deploy` using `DIRECT_DATABASE_URL` before production traffic
- **Media Uploads**: Configure `STORAGE_PROVIDER=cloudinary` with `CLOUDINARY_*` credentials in Vercel Preview & Production
