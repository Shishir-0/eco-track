# EcoTrack — REST API Documentation

- **Base URL**: `/api/v1` (controlled via `NEXT_PUBLIC_API_URL`, defaulting to `/api/v1`)
- **Primary Serverless Runtime (Vercel)**: Served natively by Next.js App Router Route Handlers in `apps/web/app/api/v1/*`.
- **Optional Standalone NestJS Runtime (`apps/api`)**: Exposes the same `/api/v1` contract plus interactive OpenAPI / Swagger UI at `/api/docs`.

## Response & Error Conventions
- Standard validation errors return `400 Bad Request` with structured field messages.
- Unauthenticated requests return `401 Unauthorized`.
- Role or institution-tenant violations return `403 Forbidden`.
- Missing resources return `404 Not Found`.
- Missing required production configuration (e.g., Cloudinary credentials in production) returns `503 Service Unavailable`.
- All list endpoints support `page`, `limit`, `sortBy`, `sortOrder`, and resource-specific filters where applicable.

---

## Endpoints by Module

### Health
- `GET /api/v1/health` — Checks database connectivity (`SELECT 1`), PostGIS extension availability, active `storageProvider`, and `runtime` (`vercel-nextjs-serverless` on Next.js; database & Redis status on standalone NestJS).

### Auth (`/api/v1/auth`)
- `POST /auth/register` — Register user, hash password (`scrypt` on Next.js serverless / `argon2id` on NestJS), issue email verification token.
- `POST /auth/verify-email` — Verify email with token.
- `POST /auth/login` — Authenticate credentials (`scrypt$` on Next.js serverless; both `argon2id` and `scrypt$` on NestJS), issue access JWT + `HttpOnly` `ecotrack_refresh` cookie.
- `POST /auth/logout` — Revoke current refresh token and clear cookie.
- `POST /auth/refresh` — Rotate refresh token (detects token reuse) and issue new access token.
- `POST /auth/forgot-password` — Generate password reset token.
- `POST /auth/reset-password` — Reset password using token.
- `GET /auth/me` — Return authenticated user profile, institution membership, and onboarding status.
- `GET /auth/sessions` — List active sessions for current user.
- `DELETE /auth/sessions/:id` — Revoke a specific session.

### Users & Onboarding (`/api/v1/users`)
- `GET /users/me` — Detailed user profile.
- `PATCH /users/me` — Update profile fields (name, timezone, avatar).
- `POST /users/me/onboarding` — Complete institution/department selection and baseline setup.
- `GET /users/me/activity` — Unified feed of recent consumption logs, reports, challenges, and achievements.

### Institutions & Departments (`/api/v1/institutions`)
- `GET /institutions` — List active institutions (public for onboarding selection).
- `POST /institutions` — Create institution (`SUPER_ADMIN`).
- `PATCH /institutions/:id` — Update institution (`SUPER_ADMIN` / scoped `INSTITUTION_ADMIN`).
- `GET /institutions/:id/departments` — List departments for an institution.
- `POST /institutions/:id/departments` — Create department (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `DELETE /institutions/:id/departments/:deptId` — Delete department.

### Plastic Products (`/api/v1/products`)
- `GET /products` — Search/filter active plastic products.
- `POST /products` — Create product (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `PATCH /products/:id` — Update product & log weight history (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `DELETE /products/:id` — Soft-deactivate product.

### Consumption Tracker (`/api/v1/consumption`)
- `POST /consumption` — Create consumption entry (validates quantity > 0, no future dates, snapshots `unitWeightGrams`).
- `GET /consumption` — Paginated, filterable consumption logs (category, date range, search).
- `GET /consumption/summary` — Daily, weekly, monthly totals & category breakdown via Impact Engine.
- `GET /consumption/trends` — Time-series trend data & historical comparison.
- `PATCH /consumption/:id` — Update own consumption log.
- `DELETE /consumption/:id` — Soft-delete own consumption log.

### Sustainable Alternatives (`/api/v1/alternatives`)
- `GET /alternatives` — List sustainable alternatives catalogue.
- `GET /alternatives/recommendations` — Personalized ranking algorithm from user's recent consumption history.
- `POST /alternatives/adoptions` — Adopt or update status of an alternative.
- `GET /alternatives/adoptions` — List user's adopted/tracked alternatives.
- `PATCH /alternatives/adoptions/:id` — Update adoption status or notes.
- `POST /alternatives` — Admin create alternative (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `PATCH /alternatives/:id` — Admin update alternative.

### Waste Segregation (`/api/v1/segregation`)
- `GET /segregation` — List/filter segregation guides by waste stream or jurisdiction.
- `GET /segregation/search` — Search items by keyword.
- `GET /segregation/:id` — Detailed disposal & preparation instructions.
- `GET /segregation/quiz/questions` — Fetch quiz questions.
- `POST /segregation/quiz/submit` — Grade quiz on backend, award verified completion points once per quiz rule.
- `POST /segregation/predict` — Image classification helper (clearly labelled as an AI prediction with confidence and manual correction).

### Waste Reports (`/api/v1/waste-reports`)
- `POST /waste-reports` — Submit litter report with coordinates, PostGIS geography point (with Haversine duplicate proximity fallback), and uploaded photo URL.
- `GET /waste-reports` — List reports (scoped to own reports for `USER`, institution for `INSTITUTION_ADMIN`, all for `SUPER_ADMIN`).
- `GET /waste-reports/hotspots` — Spatial hotspot aggregation (PostGIS with portable fallback).
- `GET /waste-reports/:id` — Report details and transition history.
- `PATCH /waste-reports/:id` — Update status (`UNDER_REVIEW`, `APPROVED`, `REJECTED`, `CANCELLED`, etc.) with strict role & non-self-verification guards.

### Challenges & Achievements (`/api/v1/challenges`, `/api/v1/achievements`)
- `GET /challenges` — List active/upcoming challenges.
- `POST /challenges/:id/join` — Join challenge.
- `GET /challenges/my` — User's joined challenges and progress.
- `POST /challenges/:id/progress` — Record progress; backend verifies eligibility & prevents duplicate/exploit claims.
- `GET /challenges/leaderboard` — Individual, department, and institution leaderboards.
- `GET /achievements` — All available badges & user's unlocked achievements.
- `POST /challenges` — Admin create challenge (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).

### Collections (`/api/v1/collections`)
- `GET /collections` — List collection assignments (filtered by partner for `WASTE_PARTNER`, institution for `INSTITUTION_ADMIN`).
- `GET /collections/partners` — List available waste management partners (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `POST /collections` — Assign a collection task (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `PATCH /collections/:id/status` — Update assignment status (`ACCEPTED`, `REJECTED`, `SCHEDULED`, `COLLECTED`, `VERIFIED`).
- `POST /collections/:id/evidence` — Partner submits collected weight, destination facility, disposal method, and evidence photo (`WASTE_PARTNER` / `SUPER_ADMIN`).

### Campaigns (`/api/v1/campaigns`)
- `GET /campaigns` — List active institutional campaigns.
- `POST /campaigns` — Create campaign (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).
- `PATCH /campaigns/:id` — Update campaign (`INSTITUTION_ADMIN` / `SUPER_ADMIN`).

### Analytics & Exports (`/api/v1/analytics`)
- `GET /analytics/user` — Full user dashboard payload from Impact Engine.
- `GET /analytics/institution` — Institution dashboard metrics, department comparisons, hotspots, collection performance.
- `GET /analytics/impact` — Public aggregate platform metrics (clearly tagged sample/seed vs real).
- `GET /analytics/export/csv` — Stream CSV report of institutional metrics/logs.
- `GET /analytics/export/pdf` — Generate downloadable PDF institutional sustainability report (`pdfkit`).

### Notifications (`/api/v1/notifications`)
- `GET /notifications` — List user notifications + unread count.
- `PATCH /notifications/:id/read` — Mark notification as read.
- `POST /notifications/read-all` — Mark all as read.
- `GET /notifications/preferences` — Get notification preferences.
- `PATCH /notifications/preferences` — Update notification preferences.

### Uploads (`/api/v1/uploads`)
- `POST /uploads/image` — Multipart image upload with MIME & magic-byte validation (`JPEG`, `PNG`, `WebP`, max 5 MB); stores in **Cloudinary** in production (or local dev `./uploads` in development) and persists `media_files` metadata.
- `GET /uploads/:id` — Serve local dev file or redirect to Cloudinary URL.
- `DELETE /uploads/:id` — Delete owned upload (or `SUPER_ADMIN` override).

### Admin (`/api/v1/admin`)
- `GET /admin/dashboard` — Institutional KPI summary.
- `GET /admin/users` — Paginated/searchable users within institution scope.
- `PATCH /admin/users/:id` — Update user status or role (within permissions).
- `GET /admin/reports` — Institution waste reports management.
- `GET /admin/collections` — Institution collections management.
- `GET /admin/audit-logs` — View security and administrative audit trail.
- `POST /admin/announcements` — Broadcast institutional announcement notification to members.
