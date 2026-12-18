# EcoTrack — Deployment Guide (Vercel Serverless & Optional Standalone API)

This guide covers deploying **EcoTrack** (`Shishir-0/eco-track`) to **Vercel** using the built-in **Next.js App Router Route Handlers (`/api/v1/*`)**, managed PostgreSQL, and managed object storage, as well as optionally deploying the standalone **NestJS backend (`apps/api`)**.

---

## 1. Deployment Architecture Overview

EcoTrack is a `pnpm` monorepo (`apps/web`, `apps/api`, `packages/shared`, `packages/config`) that supports two deployment topologies:

1. **Vercel Full-Stack Serverless (Recommended Primary Deployment)**
   - **Frontend & API (`apps/web`)**: Hosted on Vercel. Next.js serves all UI pages and handles all `/api/v1/*` endpoints via serverless App Router Route Handlers (`apps/web/app/api/v1/**` + `apps/web/lib/server/**`).
   - **Database**: Managed PostgreSQL (e.g., **Neon** or **Supabase**) with pooled runtime connections (`DATABASE_URL`) and direct non-pooled migration connections (`DIRECT_DATABASE_URL`). PostGIS is supported and recommended; geospatial routes also include a portable Haversine fallback when PostGIS is unavailable.
   - **Object Storage**: **Cloudinary** (`STORAGE_PROVIDER=cloudinary`) for litter report photos and waste collection evidence. Local filesystem uploads are explicitly rejected in production (`VERCEL=1` or `NODE_ENV=production`).
   - **Optional Serverless Services**: **Upstash QStash** (`QSTASH_TOKEN`) for asynchronous notification dispatch and **Resend** (`RESEND_API_KEY`) for transactional emails.

2. **Hybrid / Standalone API Deployment (Optional)**
   - Deploy `apps/web` to Vercel with `NEXT_PUBLIC_API_URL=https://<your-api-domain>/api/v1`, and host `apps/api` (NestJS + BullMQ + Redis + Swagger `/api/docs`) on a Node/container platform (e.g., Railway, Render, Fly.io, AWS ECS).

---

## 2. GitHub & Vercel Project Setup

### Repository & Branch Strategy
- **GitHub Repository**: `Shishir-0/eco-track`
- **Production Branch**: `main` — every push/merge to `main` triggers a Vercel **Production** deployment.
- **Preview Deployments**: Every Pull Request and non-`main` branch push automatically creates an isolated Vercel **Preview** deployment.

### Package Manager
- **Package Manager**: `pnpm` (9+), configured via `pnpm-workspace.yaml` and `pnpm-lock.yaml` at the repository root.

### Vercel Project Configuration

#### Option A: Project Root Directory = `apps/web` (Recommended)
1. Import `Shishir-0/eco-track` in the Vercel Dashboard.
2. Set **Root Directory** to `apps/web`.
3. **Framework Preset**: `Next.js` (auto-detected).
4. **Install Command**: `pnpm install` (Vercel resolves the monorepo lockfile from the repository root).
5. **Build Command**:
   ```bash
   pnpm --filter @ecotrack/shared build && pnpm build
   ```
   > **Note:** `apps/web/package.json` runs `prisma generate --schema=../../apps/api/prisma/schema.prisma` in both `postinstall` and `build`, ensuring `@prisma/client` is generated before `next build`. Building `@ecotrack/shared` first ensures workspace types/dist artifacts are compiled cleanly.

#### Option B: Project Root Directory = `.` (Monorepo Root)
If you leave **Root Directory** as `.` (repository root):
1. **Framework Preset**: `Next.js`
2. **Install Command**: `pnpm install`
3. **Build Command**:
   ```bash
   pnpm --filter @ecotrack/shared build && pnpm --filter @ecotrack/web build
   ```
4. **Output Directory**: `apps/web/.next`

---

## 3. Environment Variables (Development / Preview / Production)

Configure environment variables separately across Vercel's **Development**, **Preview**, and **Production** scopes. Refer to [`.env.example`](./.env.example) for the full template.

> **Security Rules:**
> - **NEVER** commit `.env`, `.env.local`, `apps/api/.env`, or `apps/web/.env.local` to GitHub.
> - **NEVER** prefix secrets (`DATABASE_URL`, `DIRECT_DATABASE_URL`, `AUTH_SECRET`, `CLOUDINARY_API_SECRET`, `QSTASH_TOKEN`, `RESEND_API_KEY`) with `NEXT_PUBLIC_`.

### Core Vercel Variables

| Variable | Development (Local `.env` / `.env.local`) | Preview (Vercel PR Previews) | Production (Vercel `main`) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | `postgresql://ecotrack:<pass>@localhost:5432/ecotrack?schema=public` | Staging/branch pooled PostgreSQL URL | Production pooled PostgreSQL URL (e.g., Neon pooler / Supabase PgBouncer) | Used at runtime by Prisma Client |
| `DIRECT_DATABASE_URL` | `postgresql://ecotrack:<pass>@localhost:5432/ecotrack?schema=public` | Staging/branch direct PostgreSQL URL | Production direct (non-pooled) PostgreSQL URL | Required for `prisma migrate deploy` |
| `AUTH_SECRET` | Local 64-char hex secret (`openssl rand -hex 32`) | Dedicated Preview 64-char hex secret | Dedicated Production 64-char hex secret | Signs HS256 access JWTs (`jose`). Rotate independently from Dev/Preview |
| `APP_URL` | `http://localhost:3000` | Preview/staging base URL (or `https://$VERCEL_URL`) | `https://<your-production-domain>` | Used for links and QStash callback URLs |
| `NEXT_PUBLIC_API_URL` | `/api/v1` | `/api/v1` | `/api/v1` | Routes frontend calls to Next.js Route Handlers |
| `STORAGE_PROVIDER` | `local` (or `cloudinary`) | `cloudinary` | `cloudinary` | Production requires managed object storage |
| `CLOUDINARY_CLOUD_NAME` | Optional if `STORAGE_PROVIDER=local` | Preview/staging Cloudinary cloud name | Production Cloudinary cloud name | Required in Vercel Preview & Production |
| `CLOUDINARY_API_KEY` | Optional if `STORAGE_PROVIDER=local` | Preview/staging Cloudinary API key | Production Cloudinary API key | Required in Vercel Preview & Production |
| `CLOUDINARY_API_SECRET` | Optional if `STORAGE_PROVIDER=local` | Preview/staging Cloudinary API secret | Production Cloudinary API secret | Server-only secret |
| `QSTASH_TOKEN` | Optional (leave empty locally) | Optional Upstash QStash token | Optional Upstash QStash token | Enables serverless async notification publish |
| `RESEND_API_KEY` | Optional (leave empty locally) | Optional Resend API key | Optional Resend API key | Transactional email delivery |
| `REQUIRE_EMAIL_VERIFICATION` | `false` | `false` (or `true` with Resend) | `true` (when Resend configured) | Enforces email verification before sign-in |
| `ENABLE_DEMO_SEED` | `true` | `false` (or `true` only on isolated staging DB) | `false` | Must be `false` in Production so demo accounts are never seeded |
| `NEXT_PUBLIC_SHOW_DEMO_LOGIN` | `true` | `false` | `false` | Controls whether demo quick-fill buttons appear on `/login` |

### Optional Additional Variables
- **QStash Webhook Verification & Endpoint**: `QSTASH_URL` (defaults to `https://qstash.upstash.io/v2/publish`), `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`
- **JWT Lifetimes & Cookies**: `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_DAYS=7`, `COOKIE_SECURE=true` (automatically enabled when `NODE_ENV=production`)
- **Upload Limits**: `MAX_UPLOAD_SIZE_BYTES=5242880` (5 MB)
- **Email Sender**: `EMAIL_FROM=noreply@yourdomain.com`

---

## 4. Running Database Migrations Safely in Production

Prisma schema and migrations live in `apps/api/prisma/` (`schema.prisma`, `migrations/`, `seed.ts`) and are shared by `apps/web`.

### Why `DIRECT_DATABASE_URL` Matters
`apps/api/prisma/schema.prisma` configures both `url = env("DATABASE_URL")` and `directUrl = env("DIRECT_DATABASE_URL")`. Connection poolers (PgBouncer / Neon Pooler) do not support PostgreSQL advisory locks used by Prisma Migrate, so `prisma migrate deploy` automatically uses `DIRECT_DATABASE_URL`.

### Production Migration Procedure
1. **Never** run `prisma migrate dev` or `prisma migrate reset` against Production.
2. Always back up or snapshot your managed PostgreSQL database before applying schema changes.
3. From a CI/CD workflow (e.g., GitHub Actions) or an operator shell configured with Production `DATABASE_URL` and `DIRECT_DATABASE_URL`, run:
   ```bash
   pnpm db:migrate:deploy
   ```
   (which executes `pnpm --filter @ecotrack/api prisma:migrate:deploy`).
4. Verify the migration state and check PostGIS availability if using spatial features:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis;
   ```
5. **Do not seed demo data in Production**: ensure `ENABLE_DEMO_SEED=false` so `apps/api/prisma/seed.ts` cannot populate demo users (`EcoDemo!2026`) into a live production database.

---

## 5. Optional Standalone `apps/api` Deployment

If you want to run the dedicated NestJS backend (`apps/api`) instead of (or alongside) the Vercel `/api/v1/*` Route Handlers — for example, to host Swagger UI (`/api/docs`) or run **BullMQ** persistent queues on Redis:

1. **Provision Infrastructure**:
   - Managed PostgreSQL + PostGIS (`DATABASE_URL`, `DIRECT_DATABASE_URL`)
   - Managed Redis 7+ (`REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`)
2. **Configure `apps/api` Environment Variables**:
   - `NODE_ENV=production`
   - `API_PORT=4000` (or platform-injected `PORT`)
   - `DATABASE_URL`, `DIRECT_DATABASE_URL`
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (64-char hex secrets)
   - `COOKIE_SECURE=true`
   - `CORS_ORIGINS=https://<your-vercel-domain>`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (or `S3_*` credentials), `STORAGE_PROVIDER=cloudinary`
   - `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
3. **Build & Start Commands**:
   ```bash
   pnpm install
   pnpm --filter @ecotrack/shared build
   pnpm --filter @ecotrack/api prisma:generate
   pnpm --filter @ecotrack/api build
   pnpm --filter @ecotrack/api prisma:migrate:deploy
   pnpm --filter @ecotrack/api start:prod
   ```
4. **Point Vercel Frontend to Standalone API**:
   - In Vercel Project Settings, set `NEXT_PUBLIC_API_URL=https://<your-api-domain>/api/v1` and redeploy `apps/web`.

---

## 6. Post-Deployment Verification

After deploying to Vercel, verify the live deployment:
1. **Health Check**:
   ```bash
   curl https://<your-vercel-domain>/api/v1/health
   ```
   Confirm HTTP `200`, `status: "ok"`, `runtime: "vercel-nextjs-serverless"`, `services.database: "up"`, and `services.storageProvider: "cloudinary"`.
2. **Auth & Cookie Flow**: Register or sign in on `/login`, verify `POST /api/v1/auth/login` sets the `HttpOnly` `ecotrack_refresh` cookie over HTTPS, and verify `/dashboard` loads real metrics.
3. **Image Upload Check**: Upload an image via waste reporting (`/dashboard/report-waste`) or `/api/v1/uploads/image` and verify a `res.cloudinary.com` HTTPS URL is returned and persisted.
