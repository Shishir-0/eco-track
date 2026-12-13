import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PeriodType } from '@prisma/client';
import { AuthService } from '../auth/auth.service';
import { AuditService } from '../common/audit/audit.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { CompleteOnboardingDto, UpdateProfileDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
  ) {}

  async getProfile(userId: string) {
    return this.authService.getMe(userId);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName.trim() } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName.trim() } : {}),
        ...(dto.timezone !== undefined ? { timezone: dto.timezone.trim() } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
      },
      include: {
        userInstitutions: {
          where: { isPrimary: true },
          include: { institution: true, department: true },
        },
      },
    });
    return this.authService.serializeUser(updated);
  }

  async completeOnboarding(userId: string, dto: CompleteOnboardingDto) {
    const institution = await this.prisma.institution.findUnique({
      where: { id: dto.institutionId, isActive: true },
    });
    if (!institution) {
      throw new NotFoundException('Selected institution not found or inactive');
    }

    if (dto.departmentId) {
      const dept = await this.prisma.department.findFirst({
        where: { id: dto.departmentId, institutionId: dto.institutionId },
      });
      if (!dept) {
        throw new BadRequestException('Selected department does not belong to this institution');
      }
    }

    const now = new Date();
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const goalEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      await tx.userInstitution.updateMany({
        where: { userId, isPrimary: true },
        data: { isPrimary: false },
      });

      await tx.userInstitution.upsert({
        where: {
          userId_institutionId: {
            userId,
            institutionId: dto.institutionId,
          },
        },
        update: {
          departmentId: dto.departmentId ?? null,
          isPrimary: true,
        },
        create: {
          userId,
          institutionId: dto.institutionId,
          departmentId: dto.departmentId ?? null,
          isPrimary: true,
        },
      });

      if (dto.baselineWeeklyGrams !== undefined && dto.baselineWeeklyGrams > 0) {
        await tx.baselineRecord.create({
          data: {
            userId,
            institutionId: dto.institutionId,
            periodType: PeriodType.WEEKLY,
            baselineWeightGrams: dto.baselineWeeklyGrams,
            baselineItemCount: Math.max(1, Math.round(dto.baselineWeeklyGrams / 15)),
            periodStart: weekStart,
            periodEnd: now,
            methodology: 'SELF_REPORTED_ONBOARDING_BASELINE',
          },
        });
      }

      if (dto.targetWeightGrams !== undefined) {
        await tx.sustainabilityGoal.updateMany({
          where: { userId, isActive: true },
          data: { isActive: false },
        });
        await tx.sustainabilityGoal.create({
          data: {
            userId,
            institutionId: dto.institutionId,
            periodType: dto.goalPeriod ?? PeriodType.WEEKLY,
            targetWeightGrams: dto.targetWeightGrams,
            startsAt: now,
            endsAt: goalEnd,
            isActive: true,
          },
        });
      }

      return tx.user.update({
        where: { id: userId },
        data: { onboardingCompleted: true },
        include: {
          userInstitutions: {
            where: { isPrimary: true },
            include: { institution: true, department: true },
          },
        },
      });
    });

    await this.auditService.log({
      actorId: userId,
      institutionId: dto.institutionId,
      action: 'USER_ONBOARDING_COMPLETED',
      entityType: 'User',
      entityId: userId,
    });

    return this.authService.serializeUser(updatedUser);
  }

  async getActivityFeed(userId: string) {
    const [logs, reports, completedChallenges, achievements] = await Promise.all([
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null },
        include: { product: true },
        orderBy: { consumedAt: 'desc' },
        take: 6,
      }),
      this.prisma.wasteReport.findMany({
        where: { reporterId: userId },
        orderBy: { reportedAt: 'desc' },
        take: 4,
      }),
      this.prisma.userChallenge.findMany({
        where: { userId, status: 'COMPLETED' },
        include: { challenge: true },
        orderBy: { completedAt: 'desc' },
        take: 4,
      }),
      this.prisma.userAchievement.findMany({
        where: { userId },
        include: { achievement: true },
        orderBy: { awardedAt: 'desc' },
        take: 4,
      }),
    ]);

    const feed = [
      ...logs.map((l) => ({
        id: `log-${l.id}`,
        type: 'CONSUMPTION_LOG',
        title: `Logged ${l.quantity}x ${l.product.name}`,
        subtitle: `${l.totalWeightGrams.toFixed(1)}g estimated plastic`,
        timestamp: l.consumedAt.toISOString(),
      })),
      ...reports.map((r) => ({
        id: `report-${r.id}`,
        type: 'WASTE_REPORT',
        title: `Waste report (${r.category})`,
        subtitle: `Status: ${r.status}`,
        timestamp: r.reportedAt.toISOString(),
      })),
      ...completedChallenges.map((c) => ({
        id: `challenge-${c.id}`,
        type: 'CHALLENGE_COMPLETED',
        title: `Completed "${c.challenge.title}"`,
        subtitle: `+${c.pointsAwarded} points`,
        timestamp: (c.completedAt ?? c.updatedAt).toISOString(),
      })),
      ...achievements.map((a) => ({
        id: `achievement-${a.id}`,
        type: 'ACHIEVEMENT_UNLOCKED',
        title: `Unlocked "${a.achievement.title}"`,
        subtitle: a.achievement.description,
        timestamp: a.awardedAt.toISOString(),
      })),
    ];

    return feed.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 12);
  }
}
