export enum UserRole {
  USER = 'USER',
  INSTITUTION_ADMIN = 'INSTITUTION_ADMIN',
  WASTE_PARTNER = 'WASTE_PARTNER',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum PlasticCategory {
  BOTTLES = 'BOTTLES',
  SNACK_WRAPPERS = 'SNACK_WRAPPERS',
  CARRY_BAGS = 'CARRY_BAGS',
  DISPOSABLE_CUPS = 'DISPOSABLE_CUPS',
  DISPOSABLE_PLATES = 'DISPOSABLE_PLATES',
  STRAWS = 'STRAWS',
  CUTLERY = 'CUTLERY',
  FOOD_PACKAGING = 'FOOD_PACKAGING',
  OTHER = 'OTHER',
}

export const PLASTIC_CATEGORY_LABELS: Record<PlasticCategory, string> = {
  [PlasticCategory.BOTTLES]: 'Plastic Bottles',
  [PlasticCategory.SNACK_WRAPPERS]: 'Snack Wrappers',
  [PlasticCategory.CARRY_BAGS]: 'Plastic Carry Bags',
  [PlasticCategory.DISPOSABLE_CUPS]: 'Disposable Cups',
  [PlasticCategory.DISPOSABLE_PLATES]: 'Disposable Plates',
  [PlasticCategory.STRAWS]: 'Plastic Straws',
  [PlasticCategory.CUTLERY]: 'Plastic Cutlery',
  [PlasticCategory.FOOD_PACKAGING]: 'Food Packaging',
  [PlasticCategory.OTHER]: 'Other Plastic Products',
};

export enum AdoptionStatus {
  INTERESTED = 'INTERESTED',
  ADOPTED = 'ADOPTED',
  PAUSED = 'PAUSED',
  DISCONTINUED = 'DISCONTINUED',
}

export enum WasteStream {
  WET = 'WET',
  DRY = 'DRY',
  SANITARY = 'SANITARY',
  SPECIAL_CARE = 'SPECIAL_CARE',
}

export const WASTE_STREAM_LABELS: Record<WasteStream, string> = {
  [WasteStream.WET]: 'Wet Waste (Organic / Biodegradable)',
  [WasteStream.DRY]: 'Dry Waste (Recyclables / Plastics / Paper)',
  [WasteStream.SANITARY]: 'Sanitary Waste',
  [WasteStream.SPECIAL_CARE]: 'Special Care / E-Waste / Hazardous',
};

export enum WasteReportStatus {
  SUBMITTED = 'SUBMITTED',
  UNDER_REVIEW = 'UNDER_REVIEW',
  APPROVED = 'APPROVED',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export enum ChallengeFrequency {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
  MONTHLY = 'MONTHLY',
}

export enum ChallengeLifecycleStatus {
  CREATED = 'CREATED',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  EXPIRED = 'EXPIRED',
}

export enum CollectionStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  SCHEDULED = 'SCHEDULED',
  COLLECTED = 'COLLECTED',
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export enum NotificationType {
  CHALLENGE_REMINDER = 'CHALLENGE_REMINDER',
  CHALLENGE_COMPLETED = 'CHALLENGE_COMPLETED',
  ACHIEVEMENT_UNLOCKED = 'ACHIEVEMENT_UNLOCKED',
  REPORT_STATUS_UPDATE = 'REPORT_STATUS_UPDATE',
  COLLECTION_ASSIGNED = 'COLLECTION_ASSIGNED',
  COLLECTION_VERIFIED = 'COLLECTION_VERIFIED',
  SUSTAINABILITY_MILESTONE = 'SUSTAINABILITY_MILESTONE',
  ADMIN_ANNOUNCEMENT = 'ADMIN_ANNOUNCEMENT',
}
