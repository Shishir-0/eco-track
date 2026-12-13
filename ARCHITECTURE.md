# EcoTrack — System Architecture

## 1. Overview

**EcoTrack** is a full-stack, multi-tenant environmental sustainability SaaS platform designed around the central workflow:

> **Measure → Understand → Reduce → Recycle → Improve**

It serves four primary personas across individuals, educational/corporate institutions, and waste management partners:

1. **Individual Users (`USER`)**: Track daily plastic consumption, visualize footprint trends, discover personalized sustainable alternatives, consult waste segregation guides, report plastic littering with geolocation & photo evidence, and participate in verified sustainability challenges.
2. **Institution Administrators (`INSTITUTION_ADMIN`)**: Monitor campus/organization-wide plastic consumption, manage departments and users, verify waste reports, coordinate collection assignments, launch campaigns, and export CSV/PDF sustainability reports.
3. **Waste Management Partners (`WASTE_PARTNER`)**: Receive and accept/reject collection assignments, schedule pickups, record physically collected quantities, upload collection completion photos, and maintain disposal facility records.
4. **Super Administrators (`SUPER_ADMIN`)**: Manage all institutions, global plastic product catalogues, alternative catalogues, segregation rules, system-wide analytics, and audit logs.

---

## 2. Monorepo Structure

```text
ecotrack/
├── apps/
│   ├── web/                         # Next.js App Router full-stack app (UI + Vercel Serverless /api/v1)
│   │   ├── app/
│   │   │   ├── api/v1/              # Built-in Next.js Route Handlers (Vercel Functions)
│   │   │   │   ├── health/          # Runtime, DB, PostGIS & storage provider check
│   │   │   │   ├── auth/            # Register, login, refresh cookie rotation, logout, sessions
│   │   │   │   ├── users/           # Profile, onboarding, unified activity feed
│   │   │   │   ├── institutions/    # Institutions & departments CRUD
│   │   │   │   ├── products/        # Plastic product catalogue & weight history
│   │   │   │   ├── consumption/     # Consumption logs, summary & trends
│   │   │   │   ├── alternatives/    # Recommendations & adoption tracking
│   │   │   │   ├── segregation/     # Disposal guides, quiz grading & image prediction helper
│   │   │   │   ├── waste-reports/   # Litter reports, spatial hotspots & status transitions
│   │   │   │   ├── challenges/      # Challenges, progress verification & leaderboards
│   │   │   │   ├── achievements/    # Badges & milestone unlocking
│   │   │   │   ├── collections/     # Partner assignments, scheduling & evidence submission
│   │   │   │   ├── campaigns/       # Institutional sustainability campaigns
│   │   │   │   ├── analytics/       # User/institution/public analytics + CSV & PDF exports
│   │   │   │   ├── notifications/   # Notification center, preferences & QStash dispatch
│   │   │   │   ├── uploads/         # Cloudinary / local dev image upload, serve & delete
│   │   │   │   └── admin/           # Admin dashboard, users, reports, collections, audit logs, announcements
│   │   │   ├── (public pages)       # /, /about, /features, /how-it-works, /impact, /contact, /login, /register, /onboarding, etc.
│   │   │   ├── dashboard/*          # User workspace (/dashboard, /tracker, /alternatives, /segregation, /report-waste, /challenges, /profile)
│   │   │   ├── admin/*              # Institution & Super Admin portal (/admin/dashboard, /users, /reports, /collections, etc.)
│   │   │   └── partner/*            # Waste Partner portal (/partner/dashboard, /assignments, /collections, /history)
│   │   ├── lib/
│   │   │   ├── server/              # Serverless backend core shared by /api/v1 Route Handlers
│   │   │   │   ├── prisma.ts        # Global singleton PrismaClient (pooled runtime URL)
│   │   │   │   ├── auth.ts          # jose HS256 JWT, opaque refresh token hashing, RBAC helpers
│   │   │   │   ├── password.ts      # Portable Node crypto.scrypt password hashing & verification
│   │   │   │   ├── http.ts          # HttpError & Zod/JSON error formatting
│   │   │   │   ├── audit.ts         # Immutable audit_logs writer
│   │   │   │   ├── notifications.ts # In-app notification persistence + optional Upstash QStash dispatch
│   │   │   │   ├── storage.ts       # Magic-byte validation, Cloudinary upload & local dev fallback
│   │   │   │   └── impact-engine.ts # Environmental Impact Calculation Engine + PDFKit report generator
│   │   │   └── ...                  # Client formatters & schemas
│   │   ├── components/              # Reusable UI primitives, layout shells, charts, forms
│   │   ├── hooks/                   # Custom React hooks (auth, debounce, geolocation, queries)
│   │   ├── services/                # Typed HTTP API client (`api-client.ts`) targeting NEXT_PUBLIC_API_URL (/api/v1)
│   │   ├── tests/                   # Vitest unit/component tests
│   │   └── e2e/                     # Playwright end-to-end tests
│   │
│   └── api/                         # Optional standalone NestJS REST API + shared Prisma schema/migrations
│       ├── prisma/                  # Canonical Prisma schema (DATABASE_URL + DIRECT_DATABASE_URL), migrations & seed.ts
│       └── src/                     # NestJS modules (Swagger /api/docs, BullMQ/Redis workers, Argon2id)
│
├── packages/
│   ├── shared/                      # Shared enums, DTO types, calculation metadata types, constants
│   └── config/                      # Shared TypeScript & linting base configurations
│
├── docker-compose.yml               # Local PostgreSQL 16 + PostGIS 3.4, Redis 7
├── package.json                     # Workspace root scripts
├── pnpm-workspace.yaml
├── DEPLOYMENT.md                    # Vercel & standalone API deployment guide
└── .env.example
```

---

## 3. Core Architectural Principles

### 3.1 Dual Backend Runtime & Strict Separation of Concerns
- **Strict Client/Server Boundary**: React UI components, hooks, and `apps/web/services/api-client.ts` contain zero hardcoded analytics, zero mock fallback arrays, and zero duplicated environmental calculation formulas. Every metric, chart, table, and action originates from authenticated HTTP calls to `NEXT_PUBLIC_API_URL` (defaulting to `/api/v1`).
- **Vercel Serverless Default (`/api/v1/*`)**: When `NEXT_PUBLIC_API_URL=/api/v1` (or unset), all API traffic is served directly by Next.js App Router Route Handlers in `apps/web/app/api/v1/*` backed by `apps/web/lib/server/*`. This allows the entire platform to deploy to Vercel as a single Next.js application without requiring a separate always-on Node server or Redis instance.
- **Optional Standalone NestJS API (`apps/api`)**: When `NEXT_PUBLIC_API_URL` points to an external host (e.g., `https://api.example.com/api/v1`), the exact same frontend calls the NestJS backend (`apps/api/src/*`), which provides Swagger UI (`/api/docs`) and Redis-backed BullMQ queues. Both runtimes share the canonical Prisma schema in `apps/api/prisma/schema.prisma`.

### 3.2 Environmental Impact Calculation Engine
Implemented identically in `apps/web/lib/server/impact-engine.ts` (Vercel serverless) and `apps/api/src/analytics/impact-engine.service.ts` (standalone NestJS), all sustainability metrics are computed on the server and returned with explicit metadata:
- `value`, `unit`, `reportingPeriod`, `methodology`, `dataSource`, `verificationStatus` (`ESTIMATED` vs `VERIFIED`).
- **Plastic Weight**: $W = \sum (Q_i \times M_i)$. Historical `consumption_logs` snapshot `unitWeightGrams` at write time so future edits to catalogue product estimates never silently rewrite historical records.
- **Plastic Reduction %**: $R = \frac{B - C}{B} \times 100$ using equivalent reporting periods, safely handling missing baselines or zero denominators (`null` / `0` with explicit status).
- **Avoided Plastic**: $A = \max(0, B - C)$ across equivalent reporting windows, plus explicitly verified reductions. Never fabricated from mere product adoption clicks.
- **Estimated vs. Reported vs. Physically Verified**: Institutional and collection dashboards maintain strict separation between estimated consumption, citizen-reported litter, and physically weighed/verified collected waste.

### 3.3 Security, Authentication & Multi-Tenancy
- **Password Hashing**:
  - `apps/web/lib/server/password.ts` uses Node's built-in `crypto.scrypt` (`scrypt$<salt>$<hash>`) exclusively for serverless portability without native C++ binary constraints.
  - `apps/api` hashes with `argon2id` and verifies both `argon2id` and `scrypt$` hashes.
- **Token Architecture**: Short-lived HS256 JWT Access Tokens (`15m`, signed via `jose` with `AUTH_SECRET` or `JWT_ACCESS_SECRET`) + rotating opaque/hashed Refresh Tokens stored in `HttpOnly`, `SameSite=Lax` cookies (`ecotrack_refresh`, scoped to `/api/v1/auth`, `secure: true` in production) and persisted as SHA-256 hashes in `refresh_tokens` for revocation and reuse detection.
- **RBAC + Tenant Isolation**: Role checks (`USER`, `INSTITUTION_ADMIN`, `WASTE_PARTNER`, `SUPER_ADMIN`) and institution scoping ensure `INSTITUTION_ADMIN` queries are strictly scoped by `institutionId`, users cannot alter their own points or verify their own waste reports, and `WASTE_PARTNER` users only access collections assigned to them.
- **File Uploads (`apps/web/lib/server/storage.ts`)**: Validated by MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), magic-byte signature verification, and `MAX_UPLOAD_SIZE_BYTES` (default 5 MB). Production (`VERCEL=1` or `NODE_ENV=production`) **requires** Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) and explicitly rejects ephemeral local disk writes.
- **Audit Logging**: Sensitive actions (login, role changes, report verification/rejection, collection verification, point grants, catalogue weight updates) append immutable records to `audit_logs`.

### 3.4 Database Pooling, Geospatial Queries & Serverless Background Jobs
- **Managed PostgreSQL Pooling**: `apps/api/prisma/schema.prisma` separates `DATABASE_URL` (pooled runtime connection string for Vercel Functions via Neon Pooler / Supabase PgBouncer) from `DIRECT_DATABASE_URL` (direct non-pooled connection for `prisma migrate deploy`).
- **Geospatial Queries (PostGIS + Portable Fallback)**: `waste_reports` stores `geography(Point, 4326)` alongside `latitude` and `longitude`, indexed with `GIST` for radius searches and duplicate proximity checks. In `apps/web/app/api/v1/waste-reports/*`, queries use PostGIS `ST_DWithin` first and automatically fall back to a portable Haversine distance calculation if the managed PostgreSQL database does not have PostGIS enabled.
- **Background Jobs**:
  - **Vercel Serverless**: `apps/web/lib/server/notifications.ts` persists in-app notifications immediately and optionally publishes asynchronous background jobs via **Upstash QStash** when `QSTASH_TOKEN` and `APP_URL` are configured.
  - **Standalone `apps/api`**: Uses **Redis + BullMQ** for notification fan-out, scheduled challenge reminders, and periodic aggregation tasks with graceful degradation.
