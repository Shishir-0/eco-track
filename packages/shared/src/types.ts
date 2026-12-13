import {
  AdoptionStatus,
  ChallengeFrequency,
  ChallengeLifecycleStatus,
  CollectionStatus,
  NotificationType,
  PlasticCategory,
  UserRole,
  WasteReportStatus,
  WasteStream,
} from './enums';

export interface MetricEnvelope<T = number | null> {
  value: T;
  unit: string;
  reportingPeriod: string;
  methodology: string;
  dataSource: string;
  verificationStatus: 'ESTIMATED' | 'REPORTED' | 'VERIFIED';
}

export interface PaginatedResult<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuthUserDTO {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  role: UserRole;
  isEmailVerified: boolean;
  onboardingCompleted: boolean;
  sustainabilityPoints: number;
  currentStreak: number;
  longestStreak: number;
  timezone: string;
  institutionId: string | null;
  institutionName: string | null;
  departmentId: string | null;
  departmentName: string | null;
}

export interface CategoryBreakdownItem {
  category: PlasticCategory;
  label: string;
  itemCount: number;
  totalWeightGrams: number;
  percentage: number;
}

export interface ConsumptionTrendPoint {
  date: string;
  itemCount: number;
  weightGrams: number;
}

export interface AlternativeSummary {
  id: string;
  name: string;
  targetCategory: PlasticCategory;
  description: string;
  environmentalBenefit: string;
  estimatedCostRange: string | null;
  imageUrl: string | null;
}

export interface UserAlternativeSummary {
  id: string;
  alternativeId: string;
  status: AdoptionStatus;
  adoptedAt: string | null;
  notes: string | null;
  alternative: AlternativeSummary;
}

export interface SegregationGuideDTO {
  id: string;
  itemName: string;
  wasteStream: WasteStream;
  materialType: string;
  isRecyclable: boolean;
  recyclabilityNote: string;
  disposalInstructions: string;
  preparationSteps: string;
  contaminationWarning: string | null;
  jurisdiction: string;
}

export interface WasteReportDTO {
  id: string;
  reporterId: string;
  institutionId: string | null;
  category: PlasticCategory;
  description: string;
  photoUrl: string | null;
  latitude: number;
  longitude: number;
  addressText: string | null;
  reportedAt: string;
  status: WasteReportStatus;
  reviewNotes: string | null;
  resolutionPhotoUrl: string | null;
  resolvedAt: string | null;
  isDemoData: boolean;
}

export interface ChallengeDTO {
  id: string;
  title: string;
  description: string;
  frequency: ChallengeFrequency;
  targetCount: number;
  pointsReward: number;
  status: ChallengeLifecycleStatus;
  startsAt: string;
  endsAt: string;
}

export interface CollectionAssignmentDTO {
  id: string;
  institutionId: string;
  wasteReportId: string | null;
  partnerId: string;
  wasteCategory: PlasticCategory;
  estimatedWeightKg: number;
  locationText: string;
  latitude: number | null;
  longitude: number | null;
  scheduledFor: string | null;
  status: CollectionStatus;
}

export interface NotificationDTO {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}
