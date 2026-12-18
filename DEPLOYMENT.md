# EcoTrack — Production Environment Migration & Vercel Deployment Guide

This guide provides the complete procedure for migrating **EcoTrack** (`Shishir-0/eco-track`, branch `main`) from local development configuration to a secure production deployment on **Vercel**.

---

## 1. Deployment Architecture Decision

EcoTrack is a `pnpm` monorepo (`apps/web`, `apps/api`, `packages/shared`, `packages/config`):

- **Primary Production Topology (Recommended — Single Vercel Project on `apps/web`)**:
  - `apps/web` is **self-contained**: all frontend pages and all REST endpoints under `/api/v1/*` are served by Next.js App Router Route Handlers (`apps/web/app/api/v1/**` + `apps/web/lib/server/**`), backed directly by PostgreSQL via `@prisma/client` (`apps/api/prisma/schema.prisma`) and `@ecotrack/shared`.
  - **PostgreSQL-Backed Distributed Rate Limiting**: Auth endpoints persist sliding-window counters in PostgreSQL (`rate_limit_buckets`), avoiding per-instance memory drift across Vercel serverless invocations.
  - **No Local Redis Needed on Vercel**: `apps/web` does **not** import BullMQ or `ioredis`; asynchronous notification fan-out optionally uses **Upstash QStash** (`QSTASH_TOKEN`).
- **Optional Standalone API Topology (`apps/api`)**:
  - Only needed if you explicitly deploy the NestJS backend (Swagger UI `/api/docs`, BullMQ + Redis worker queues) on a persistent Node/container host (Railway, Render, Fly.io, AWS ECS) and set `NEXT_PUBLIC_API_URL=https://<api-domain>/api/v1` in Vercel. **Do not** deploy `apps/api` to Vercel serverless functions.

---

## 2. Required External Services

| Service | Purpose | Required in Vercel Production? |
| :--- | :--- | :--- |
| **Vercel** | Hosting `apps/web` frontend, Edge Middleware & `/api/v1/*` Serverless Functions | **Yes** |
| **Managed PostgreSQL (+ PostGIS)** (Neon or Supabase) | Relational data, spatial litter queries, sessions, distributed rate limits | **Yes** |
| **Cloudinary** | Persistent image storage for litter reports & collection evidence | **Yes** |
| **Resend** | Transactional verification & password-reset emails | Recommended (Required if `REQUIRE_EMAIL_VERIFICATION=true`) |
| **Upstash QStash** | Serverless HTTP queue for notification delivery | Optional |
| **Managed Redis 7+** | BullMQ job queue **only** if running standalone `apps/api` | Not needed on Vercel (`apps/web` only) |

---

## 3. Managed Database Creation & PostGIS Setup

1. Create a production PostgreSQL 16 database in **Neon** or **Supabase** (choose a region close to your Vercel Serverless Function region, e.g., `iad1` / `sin1` / `bom1`).
2. Obtain **both** connection strings from your database dashboard:
   - **Pooled URL (`DATABASE_URL`)**: PgBouncer / Neon Pooler hostname (`?sslmode=require`, plus `?pgbouncer=true` if recommended by your provider). Used by Prisma Client at runtime in Vercel serverless functions.
   - **Direct URL (`DIRECT_DATABASE_URL`)**: Non-pooled direct Postgres hostname (`?sslmode=require`). Used by `prisma migrate deploy` (`apps/api/prisma/schema.prisma` binds `directUrl = env("DIRECT_DATABASE_URL")`).
3. **Enable PostGIS BEFORE running initial migrations** (required because `20261201191507_init` defines `"location_point" geography(Point, 4326)`):
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis SCHEMA public;
   SELECT extname, extversion FROM pg_extension WHERE extname = 'postgis';
   ```
   > On Supabase, if PostGIS defaults to the `extensions` schema, enable it in `public` or verify `geography` resolves in `search_path` before running migrations.

---

## 4. Safe Production Database Migration Procedure

Prisma schema and migrations reside at `apps/api/prisma/` and are shared by both `apps/web` and `apps/api`.

1. **Never** run `prisma migrate dev`, `prisma db push --force-reset`, or `prisma migrate reset` against production.
2. Snapshot/back up your managed database before schema changes.
3. Run migrations from an operator shell or CI job configured with Production `DATABASE_URL` and `DIRECT_DATABASE_URL`:
   ```bash
   pnpm db:generate
   pnpm db:migrate:deploy
   ```
4. Verify migration status:
   ```bash
   pnpm --filter @ecotrack/api exec prisma migrate status
   ```
5. **Do not seed demo users (`EcoDemo!2026`) in production**: `apps/api/prisma/seed.ts` explicitly aborts when `NODE_ENV=production` or `ENABLE_DEMO_SEED=false`. Provision initial production institutions and real admin accounts directly or change/remove any bootstrap credentials immediately.

---

## 5. Cloudinary Setup (Persistent Media Storage)

Vercel serverless filesystems are read-only/ephemeral; production rejects `STORAGE_PROVIDER=local` with HTTP `503`.

1. Create a Cloudinary account and open **Dashboard / Programmable Media → API Keys**.
2. Record `Cloud Name`, `API Key`, and `API Secret`.
3. Set in Vercel (**Server-Only**, never `NEXT_PUBLIC_`):
   - `STORAGE_PROVIDER=cloudinary`
   - `CLOUDINARY_CLOUD_NAME=<cloud_name>`
   - `CLOUDINARY_API_KEY=<api_key>`
   - `CLOUDINARY_API_SECRET=<api_secret>`
   - `MAX_UPLOAD_SIZE_BYTES=5242880`
4. Verify uploaded images return `https://res.cloudinary.com/...` URLs via `POST /api/v1/uploads/image`.

---

## 6. Resend Email Setup (Transactional Verification & Password Reset)

1. Create a Resend account, verify your sending domain (SPF/DKIM DNS records), and generate an API key.
2. Configure in Vercel (**Server-Only**):
   - `RESEND_API_KEY=<re_...>`
   - `EMAIL_FROM=EcoTrack <noreply@your-verified-domain.com>`
   - `REQUIRE_EMAIL_VERIFICATION=true`
3. Behavior when `RESEND_API_KEY` is **omitted**:
   - Leave `REQUIRE_EMAIL_VERIFICATION=false`. Users are verified upon registration so they are never trapped on `/verify-email`. Setting `REQUIRE_EMAIL_VERIFICATION=true` in production without `RESEND_API_KEY` intentionally fails closed with HTTP `503`.

---

## 7. Redis Setup (Standalone `apps/api` Only)

- **Vercel (`apps/web`) does NOT use Redis.** Rate limiting uses PostgreSQL (`rate_limit_buckets`), and auth sessions use JWT cookies + PostgreSQL `refresh_tokens`.
- If hosting `apps/api` separately, provision managed Redis 7+ (e.g., Upstash Redis with TLS or Railway/Render Redis) and supply `REDIS_HOST`, `REDIS_PORT`, and `REDIS_PASSWORD` to `apps/api`. Never use `localhost` in production.

---

## 8. Authentication Secret Generation & Cookie Security

Generate a fresh 64-character hex secret independently for Preview and Production (never reuse development secrets):

```bash
openssl rand -hex 32
```

- Set `AUTH_SECRET` in Vercel (used by both Next.js Node Route Handlers and Edge Middleware `crypto.subtle`).
- Keep `COOKIE_SECURE=true` (or omit on HTTPS, as Vercel sets `x-forwarded-proto: https`). `ecotrack_access` (`HttpOnly`, `SameSite=Lax`, `Path=/`, 15m) and `ecotrack_refresh` (`HttpOnly`, `SameSite=Lax`, `Path=/api/v1/auth`, 7d) are issued over HTTPS only.
- **Note on credential rotation**: If any secret in local `.env` or `apps/api/.env` was ever shared, generate brand-new production values for `AUTH_SECRET`, `JWT_ACCESS_SECRET`, `POSTGRES_PASSWORD`, `DATABASE_URL`, and `CLOUDINARY_API_SECRET`.

---

## 9. Exact Vercel Project Settings

Configure in **Vercel Dashboard → Project Settings → Build & Development Settings**:

| Setting | Exact Value |
| :--- | :--- |
| **Project Name** | `eco-track` (or your chosen Vercel project name) |
| **Root Directory** | `apps/web` |
| **Framework Preset** | `Next.js` |
| **Node.js Version** | `20.x` or `22.x` (`package.json` specifies `>=20.0.0`) |
| **Package Manager** | `pnpm` (`>=9.0.0`) |
| **Install Command** | `pnpm install` |
| **Build Command** | `pnpm --filter @ecotrack/shared build && pnpm build` |
| **Output Directory** | `.next` (default relative to Root Directory `apps/web`) |

> `apps/web/package.json` runs `prisma generate --schema=../../apps/api/prisma/schema.prisma` in both `postinstall` and `build`, and `pnpm --filter @ecotrack/shared build` compiles `@ecotrack/shared` before `next build`.

---

## 10. Complete Environment Variable Inventory

### A. `apps/web` Variables on Vercel (Production & Preview)

| Variable | Scope / Visibility | Timing | Required? | Production Value / Guidance |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Secret (Server) | Runtime | **Required** | Managed Postgres pooled URL (`?sslmode=require`) |
| `DIRECT_DATABASE_URL` | Secret (Server) | Migrate / Runtime | **Required** | Managed Postgres direct URL for `prisma migrate deploy` |
| `AUTH_SECRET` | Secret (Server + Edge) | Runtime | **Required** | 64-char hex (`openssl rand -hex 32`) |
| `APP_URL` | Non-secret | Runtime | **Required** | `https://your-production-domain.com` (no trailing slash) |
| `NEXT_PUBLIC_API_URL` | Public (Client) | Build + Runtime | **Required** | `/api/v1` (or standalone `apps/api` URL if Option B) |
| `STORAGE_PROVIDER` | Non-secret (Server) | Runtime | **Required** | `cloudinary` (`local` is rejected in production) |
| `CLOUDINARY_CLOUD_NAME` | Non-secret (Server) | Runtime | **Required** | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Secret (Server) | Runtime | **Required** | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Secret (Server) | Runtime | **Required** | Cloudinary API secret |
| `ENABLE_DEMO_SEED` | Non-secret | Runtime | **Required** | `false` |
| `NEXT_PUBLIC_SHOW_DEMO_LOGIN` | Public (Client) | Build-time | **Required** | `false` |
| `COOKIE_SECURE` | Non-secret (Server) | Runtime | Optional | `true` (defaults to `true` on HTTPS/Vercel) |
| `JWT_ACCESS_EXPIRES_IN` | Non-secret (Server) | Runtime | Optional | `15m` |
| `JWT_REFRESH_EXPIRES_DAYS` | Non-secret (Server) | Runtime | Optional | `7` |
| `MAX_UPLOAD_SIZE_BYTES` | Non-secret (Server) | Runtime | Optional | `5242880` (5 MB) |
| `RESEND_API_KEY` | Secret (Server) | Runtime | Optional* | Resend API key (*Required if `REQUIRE_EMAIL_VERIFICATION=true`) |
| `EMAIL_FROM` | Non-secret (Server) | Runtime | Optional | `EcoTrack <noreply@your-verified-domain.com>` |
| `REQUIRE_EMAIL_VERIFICATION` | Non-secret (Server) | Runtime | Optional | `true` when Resend configured, else `false` |
| `QSTASH_TOKEN` | Secret (Server) | Runtime | Optional | Upstash QStash publish token |
| `QSTASH_URL` | Non-secret (Server) | Runtime | Optional | `https://qstash.upstash.io/v2/publish` |

### B. Variables NOT to Add to Vercel (`apps/web`)
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` (local Docker Compose only)
- `LOCAL_UPLOAD_DIR` (local dev disk only; disallowed in production)
- `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `API_PORT`, `CORS_ORIGINS`, `WEB_URL` (`apps/api` NestJS only)
- `JWT_ACCESS_SECRET` (optional alias in `apps/web`; prefer `AUTH_SECRET` alone on Vercel unless sharing secrets with `apps/api`)
- Never set `NODE_ENV` manually on Vercel (Vercel manages `NODE_ENV=production`).

### C. Standalone `apps/api` Variables (Only if Hosting NestJS Separately)
`NODE_ENV=production`, `API_PORT`, `DATABASE_URL`, `DIRECT_DATABASE_URL`, `JWT_ACCESS_SECRET` (64-char hex), `JWT_ACCESS_EXPIRES_IN=15m`, `JWT_REFRESH_EXPIRES_DAYS=7`, `COOKIE_SECURE=true`, `CORS_ORIGINS=https://your-production-domain.com`, `WEB_URL=https://your-production-domain.com`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `MAX_UPLOAD_SIZE_BYTES=5242880`, `ENABLE_DEMO_SEED=false`.

---

## 11. Production Domain Configuration

1. Add your custom domain (e.g., `app.ecotrack.org`) under **Vercel → Project Settings → Domains**.
2. Set DNS `A` / `CNAME` records as instructed by Vercel and wait for TLS certificate issuance.
3. Update `APP_URL` in Vercel **Environment Variables** to `https://app.ecotrack.org` and trigger a redeploy so email links match the live domain.

---

## 12. Step-by-Step Deployment Procedure

1. Verify GitHub repository `Shishir-0/eco-track` on `main` has the latest clean commit and `.env*` secrets are excluded.
2. Provision Managed PostgreSQL (Neon/Supabase), enable `postgis`, and run `pnpm db:migrate:deploy`.
3. Provision Cloudinary (and Resend if email verification is enabled).
4. Import `Shishir-0/eco-track` into Vercel with Root Directory `apps/web`, Build Command `pnpm --filter @ecotrack/shared build && pnpm build`.
5. Populate all Production & Preview Environment Variables from Section 10.A.
6. Trigger **Deploy** and verify build logs succeed cleanly.

---

## 13. Post-Deployment Smoke Tests

1. **Health Endpoint**:
   ```bash
   curl -i https://<your-domain>/api/v1/health
   ```
   Confirm HTTP `200`, security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`), `status: "ok"`, `services.database: "up"`, `services.postgis: "up"`, `services.storageProvider: "cloudinary"`, `services.storageConfigured: true`.
2. **Auth & Session Persistence**: Open `/login` and confirm demo quick-fill buttons are **hidden**; register a fresh user, verify `Set-Cookie` contains `HttpOnly; Secure; SameSite=Lax`, reload `/dashboard` (remains signed in), sign out cleanly, and verify `/dashboard` and `/admin/dashboard` redirect unauthenticated visitors to `/login`.
3. **RBAC & Core Flows**: Confirm `USER` receives `403` from `/api/v1/admin/dashboard` and redirects away from `/admin/*`; log a consumption record and verify analytics update; upload a litter report photo via `/dashboard/report-waste` and confirm a persistent `https://res.cloudinary.com/...` URL.
4. **Rate Limiting**: Trigger repeated invalid `POST /api/v1/auth/login` calls and verify HTTP `429` persists across cold/concurrent serverless requests via `rate_limit_buckets`.

---

## 14. Rollback Procedure

1. **Application Rollback**: In **Vercel → Deployments**, locate the previous healthy Production deployment, click the menu (`...`), and choose **Instant Rollback**.
2. **Database Safety**: Never roll back schema with `prisma migrate reset`. If a future migration causes issues, apply a forward-fix migration or restore your managed PostgreSQL point-in-time snapshot taken before deployment.

---

## 15. Troubleshooting

| Symptom | Cause | Fix |
| :--- | :--- | :--- |
| `type "geography" does not exist` during `migrate deploy` | PostGIS not enabled before first migration | Run `CREATE EXTENSION IF NOT EXISTS postgis SCHEMA public;` then retry `pnpm db:migrate:deploy`. |
| `HTTP 500 Server authentication secret is not configured` | Missing or placeholder `AUTH_SECRET` in Vercel | Set a 64-char hex `AUTH_SECRET` in Vercel and redeploy. |
| `HTTP 503` on image upload or `storageConfigured: false` in `/api/v1/health` | `STORAGE_PROVIDER=local` or missing Cloudinary secrets in production | Set `STORAGE_PROVIDER=cloudinary` and valid `CLOUDINARY_*` env vars, then redeploy. |
| `HTTP 503 REQUIRE_EMAIL_VERIFICATION=true requires RESEND_API_KEY` | Verification forced without Resend key | Add `RESEND_API_KEY` + verified `EMAIL_FROM`, or set `REQUIRE_EMAIL_VERIFICATION=false`. |
| `Can't reach database server` / advisory lock timeout during `migrate deploy` | Pooled URL passed as `DIRECT_DATABASE_URL` | Set `DIRECT_DATABASE_URL` to the non-pooled direct PostgreSQL host URL. |
| Demo quick-fill buttons visible in production `/login` | `NEXT_PUBLIC_SHOW_DEMO_LOGIN=true` baked at build time | Set `NEXT_PUBLIC_SHOW_DEMO_LOGIN=false` in Vercel and redeploy. |
