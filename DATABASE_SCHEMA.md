# EcoTrack — Database Schema Specification

Engine: **PostgreSQL 16** with **PostGIS 3.4** (`CREATE EXTENSION IF NOT EXISTS postgis;`)
ORM: **Prisma ORM** (`apps/api/prisma/schema.prisma`)

---

## Entity Overview & Relationships

### 1. Identity & Multi-Tenancy
- **`users`**: Core user account (`id`, `email` unique, `passwordHash`, `firstName`, `lastName`, `avatarUrl`, `role` enum `USER | INSTITUTION_ADMIN | WASTE_PARTNER | SUPER_ADMIN`, `isEmailVerified`, `emailVerificationToken`, `onboardingCompleted`, `sustainabilityPoints`, `currentStreak`, `longestStreak`, `lastActivityDate`, `timezone`, `isActive`, `deletedAt`, `createdAt`, `updatedAt`).
- **`refresh_tokens`**: Rotating session tokens (`id`, `userId`, `tokenHash`, `userAgent`, `ipAddress`, `expiresAt`, `revokedAt`, `replacedByTokenId`, `createdAt`).
- **`password_reset_tokens`**: Secure reset tokens (`id`, `userId`, `tokenHash`, `expiresAt`, `usedAt`, `createdAt`).
- **`institutions`**: Participating colleges, universities, or organizations (`id`, `name`, `slug` unique, `type`, `city`, `state`, `country`, `latitude`, `longitude`, `isActive`, `createdAt`, `updatedAt`).
- **`departments`**: Sub-units within an institution (`id`, `institutionId`, `name`, `code`, `createdAt`, `updatedAt`). Unique on `(institutionId, name)`.
- **`user_institutions`**: Associates users to an institution and optional department (`id`, `userId`, `institutionId`, `departmentId`, `memberRole`, `joinedAt`, `isPrimary`).

### 2. Plastic Consumption & Catalogue
- **`plastic_products`**: Configurable product catalogue (`id`, `name`, `category` enum `BOTTLES | SNACK_WRAPPERS | CARRY_BAGS | DISPOSABLE_CUPS | DISPOSABLE_PLATES | STRAWS | CUTLERY | FOOD_PACKAGING | OTHER`, `estimatedWeightGrams`, `unit`, `description`, `institutionId` nullable for global vs institution-specific, `isActive`, `createdAt`, `updatedAt`).
- **`product_weight_history`**: Preserves historical product weight changes (`id`, `productId`, `previousWeightGrams`, `newWeightGrams`, `changedByUserId`, `reason`, `createdAt`).
- **`consumption_logs`**: Individual plastic consumption entries (`id`, `userId`, `institutionId`, `departmentId`, `productId`, `quantity`, `unitWeightGrams` snapshotted at log time, `totalWeightGrams`, `consumedAt`, `notes`, `isDemoData`, `deletedAt`, `createdAt`, `updatedAt`). Indexed on `(userId, consumedAt)` and `(institutionId, consumedAt)`.
- **`baseline_records`**: Reference consumption baselines for reduction and avoided-plastic calculations (`id`, `userId`, `institutionId`, `periodType` enum `DAILY | WEEKLY | MONTHLY`, `baselineWeightGrams`, `baselineItemCount`, `periodStart`, `periodEnd`, `methodology`, `createdAt`, `updatedAt`).
- **`sustainability_goals`**: User or institution reduction targets (`id`, `userId`, `institutionId`, `periodType`, `targetWeightGrams`, `targetReductionPct`, `startsAt`, `endsAt`, `isActive`, `createdAt`, `updatedAt`).

### 3. Sustainable Alternatives
- **`alternatives`**: Sustainable substitutes (`id`, `name`, `targetCategory` matching product categories, `description`, `environmentalBenefit`, `estimatedCostRange`, `imageUrl`, `isActive`, `createdAt`, `updatedAt`).
- **`user_alternatives`**: User adoption tracking (`id`, `userId`, `alternativeId`, `status` enum `INTERESTED | ADOPTED | PAUSED | DISCONTINUED`, `adoptedAt`, `notes`, `createdAt`, `updatedAt`). Unique on `(userId, alternativeId)`.

### 4. Waste Segregation Knowledge Base
- **`segregation_guides`**: Searchable disposal guides (`id`, `itemName`, `wasteStream` enum `WET | DRY | SANITARY | SPECIAL_CARE`, `materialType`, `isRecyclable`, `recyclabilityNote`, `disposalInstructions`, `preparationSteps`, `contaminationWarning`, `jurisdiction` default `'IN-GENERAL'`, `institutionId` nullable, `createdAt`, `updatedAt`).
- **`segregation_quiz_questions`** & **`segregation_quiz_attempts`**: Quiz questions and persisted user attempts with server-computed scores.

### 5. Waste Reporting & Geospatial Hotspots
- **`waste_reports`**: Littering incidents (`id`, `reporterId`, `institutionId`, `category`, `description`, `photoUrl`, `latitude`, `longitude`, `locationPoint` PostGIS `Unsupported("geography(Point, 4326)")`, `addressText`, `reportedAt`, `status` enum `SUBMITTED | UNDER_REVIEW | APPROVED | ASSIGNED | IN_PROGRESS | RESOLVED | REJECTED | CANCELLED`, `reviewerId`, `reviewNotes`, `resolutionPhotoUrl`, `resolvedAt`, `isDemoData`, `createdAt`, `updatedAt`). GIST index on `locationPoint`.
- **`waste_report_updates`**: Immutable status transition audit trail (`id`, `reportId`, `actorId`, `fromStatus`, `toStatus`, `comment`, `createdAt`).

### 6. Gamification & Campaigns
- **`challenges`**: Daily, weekly, or monthly sustainability challenges (`id`, `institutionId` nullable, `title`, `description`, `frequency` enum `DAILY | WEEKLY | MONTHLY`, `targetCount`, `pointsReward`, `status` enum `CREATED | ACTIVE | COMPLETED | EXPIRED`, `startsAt`, `endsAt`, `verificationRule`, `createdAt`, `updatedAt`).
- **`user_challenges`**: Participation and progress (`id`, `userId`, `challengeId`, `progressCount`, `status` enum `IN_PROGRESS | COMPLETED | EXPIRED`, `completedAt`, `pointsAwarded`, `createdAt`, `updatedAt`). Unique on `(userId, challengeId)`.
- **`achievements`**: Milestone definitions (`id`, `code` unique, `title`, `description`, `iconName`, `pointsBonus`, `criteriaType`, `criteriaThreshold`, `createdAt`).
- **`user_achievements`**: Earned badges (`id`, `userId`, `achievementId`, `awardedAt`). Unique on `(userId, achievementId)`.
- **`campaigns`**: Institutional awareness/cleanup campaigns (`id`, `institutionId`, `title`, `description`, `bannerUrl`, `startsAt`, `endsAt`, `targetGoal`, `status`, `createdById`, `createdAt`, `updatedAt`).

### 7. Waste Collection Management
- **`collection_assignments`**: Tasks assigned to waste partners (`id`, `institutionId`, `wasteReportId` nullable, `partnerId`, `assignedById`, `wasteCategory`, `estimatedWeightKg`, `locationText`, `latitude`, `longitude`, `scheduledFor`, `status` enum `PENDING | ACCEPTED | SCHEDULED | COLLECTED | VERIFIED | REJECTED`, `rejectionReason`, `createdAt`, `updatedAt`).
- **`collection_records`**: Physical collection completion & verification (`id`, `assignmentId` unique, `partnerId`, `actualWeightKg`, `destinationFacility`, `disposalMethod`, `evidencePhotoUrl`, `collectedAt`, `notes`, `verifiedById`, `verifiedAt`, `verificationNotes`, `createdAt`, `updatedAt`).

### 8. Notifications, Media & Audit Logs
- **`notifications`**: In-app alerts (`id`, `userId`, `type`, `title`, `message`, `metadata` JSONB, `isRead`, `readAt`, `createdAt`).
- **`notification_preferences`**: Per-user channel/type toggles (`id`, `userId` unique, `challengeReminders`, `reportUpdates`, `collectionUpdates`, `achievements`, `announcements`, `updatedAt`).
- **`media_files`**: Uploaded file metadata (`id`, `ownerId`, `storageProvider` enum `LOCAL | S3 | CLOUDINARY`, `storageKey`, `url`, `mimeType`, `sizeBytes`, `purpose`, `createdAt`).
- **`audit_logs`**: Security and operational audit trail (`id`, `actorId`, `institutionId`, `action`, `entityType`, `entityId`, `details` JSONB, `ipAddress`, `createdAt`).
