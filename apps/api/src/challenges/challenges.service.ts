import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ChallengeLifecycleStatus,
  NotificationType,
  UserChallengeStatus,
  UserRole,
} from '@prisma/client';
import { AchievementsService } from '../achievements/achievements.module';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CreateChallengeDto,
  RecordChallengeProgressDto,
  UpdateChallengeDto,
} from './dto/challenges.dto';

@Injectable()
export class ChallengesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly achievementsService: AchievementsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listChallenges(user: RequestUser) {
    const now = new Date();
    // Auto-expire past challenges cleanly
    await this.prisma.challenge.updateMany({
      where: { status: ChallengeLifecycleStatus.ACTIVE, endsAt: { lt: now } },
      data: { status: ChallengeLifecycleStatus.EXPIRED },
    });

    const [challenges, userEntries] = await Promise.all([
      this.prisma.challenge.findMany({
        where: {
          OR: [
            { institutionId: null },
            ...(user.institutionId ? [{ institutionId: user.institutionId }] : []),
          ],
        },
        orderBy: [{ status: 'asc' }, { endsAt: 'asc' }],
      }),
      this.prisma.userChallenge.findMany({
        where: { userId: user.id },
      }),
    ]);

    const userMap = new Map(userEntries.map((u) => [u.challengeId, u]));
    return challenges.map((ch) => ({
      ...ch,
      userParticipation: userMap.get(ch.id) ?? null,
    }));
  }

  async myChallenges(userId: string) {
    return this.prisma.userChallenge.findMany({
      where: { userId },
      include: { challenge: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async joinChallenge(user: RequestUser, challengeId: string) {
    const challenge = await this.prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) {
      throw new NotFoundException('Challenge not found');
    }
    if (challenge.status !== ChallengeLifecycleStatus.ACTIVE || challenge.endsAt < new Date()) {
      throw new BadRequestException('Challenge is not currently active');
    }
    if (challenge.institutionId && challenge.institutionId !== user.institutionId) {
      throw new ForbiddenException('This challenge belongs to another institution');
    }

    const existing = await this.prisma.userChallenge.findUnique({
      where: { userId_challengeId: { userId: user.id, challengeId } },
    });
    if (existing) {
      throw new ConflictException('You have already joined this challenge');
    }

    return this.prisma.userChallenge.create({
      data: {
        userId: user.id,
        challengeId,
        progressCount: 0,
        status: UserChallengeStatus.IN_PROGRESS,
      },
      include: { challenge: true },
    });
  }

  async recordProgress(user: RequestUser, challengeId: string, dto: RecordChallengeProgressDto) {
    const participation = await this.prisma.userChallenge.findUnique({
      where: { userId_challengeId: { userId: user.id, challengeId } },
      include: { challenge: true },
    });
    if (!participation) {
      throw new NotFoundException('Join the challenge before logging progress');
    }
    if (participation.status === UserChallengeStatus.COMPLETED) {
      throw new ConflictException('Challenge already completed; duplicate reward claims are blocked');
    }
    if (
      participation.challenge.status !== ChallengeLifecycleStatus.ACTIVE ||
      participation.challenge.endsAt < new Date()
    ) {
      throw new BadRequestException('Challenge has ended');
    }

    // Prevent rapid repeat farming on multi-day challenges
    const todayKey = new Date().toISOString().slice(0, 10);
    if (
      participation.challenge.targetCount > 1 &&
      participation.lastLogDate?.toISOString().slice(0, 10) === todayKey
    ) {
      throw new ConflictException(
        'Progress for this multi-day challenge has already been recorded today',
      );
    }

    // Verify backend-controlled rule if verificationRule requires consumption/quiz/report activity
    if (participation.challenge.verificationRule === 'SEGREGATION_QUIZ_PASS') {
      const passedQuiz = await this.prisma.segregationQuizAttempt.findFirst({
        where: { userId: user.id, pointsEarned: { gt: 0 } },
      });
      if (!passedQuiz) {
        throw new BadRequestException(
          'Complete and pass the Waste Segregation Quiz first to verify this challenge',
        );
      }
    }

    const increment = Math.min(dto.increment ?? 1, 1); // Server caps step to 1 per check-in
    const nextProgress = Math.min(
      participation.challenge.targetCount,
      participation.progressCount + increment,
    );
    const completedNow = nextProgress >= participation.challenge.targetCount;
    const pointsToAward = completedNow ? participation.challenge.pointsReward : 0;

    const updated = await this.prisma.$transaction(async (tx) => {
      const uc = await tx.userChallenge.update({
        where: { id: participation.id },
        data: {
          progressCount: nextProgress,
          lastLogDate: new Date(),
          status: completedNow ? UserChallengeStatus.COMPLETED : UserChallengeStatus.IN_PROGRESS,
          completedAt: completedNow ? new Date() : null,
          pointsAwarded: completedNow ? pointsToAward : 0,
        },
        include: { challenge: true },
      });

      if (completedNow && pointsToAward > 0) {
        await tx.user.update({
          where: { id: user.id },
          data: { sustainabilityPoints: { increment: pointsToAward } },
        });
      }

      return uc;
    });

    if (completedNow) {
      await this.notificationsService.dispatch({
        userId: user.id,
        type: NotificationType.CHALLENGE_COMPLETED,
        title: `Challenge Completed: ${participation.challenge.title}`,
        message: `You earned ${pointsToAward} sustainability points.`,
        metadata: { challengeId, pointsAwarded: pointsToAward },
      });
      await this.achievementsService.evaluateAndAward(user.id);
    }

    return updated;
  }

  async getLeaderboards(user: RequestUser) {
    const instId = user.institutionId;

    const [individualUsers, departments, institutions] = await Promise.all([
      this.prisma.user.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          ...(instId ? { userInstitutions: { some: { institutionId: instId } } } : {}),
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          sustainabilityPoints: true,
          currentStreak: true,
          userInstitutions: {
            where: { isPrimary: true },
            include: { department: true },
          },
        },
        orderBy: { sustainabilityPoints: 'desc' },
        take: 15,
      }),
      instId
        ? this.prisma.department.findMany({
            where: { institutionId: instId },
            include: {
              userInstitutions: {
                include: {
                  user: { select: { sustainabilityPoints: true } },
                },
              },
            },
          })
        : Promise.resolve([]),
      this.prisma.institution.findMany({
        where: { isActive: true },
        include: {
          userInstitutions: {
            include: {
              user: { select: { sustainabilityPoints: true } },
            },
          },
        },
      }),
    ]);

    const departmentLeaderboard = departments
      .map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        memberCount: d.userInstitutions.length,
        totalPoints: d.userInstitutions.reduce(
          (sum, ui) => sum + ui.user.sustainabilityPoints,
          0,
        ),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);

    const institutionLeaderboard = institutions
      .map((inst) => ({
        id: inst.id,
        name: inst.name,
        city: inst.city,
        memberCount: inst.userInstitutions.length,
        totalPoints: inst.userInstitutions.reduce(
          (sum, ui) => sum + ui.user.sustainabilityPoints,
          0,
        ),
      }))
      .sort((a, b) => b.totalPoints - a.totalPoints);

    return {
      individuals: individualUsers.map((u, idx) => ({
        rank: idx + 1,
        id: u.id,
        name: `${u.firstName} ${u.lastName}`,
        department: u.userInstitutions[0]?.department?.name ?? null,
        points: u.sustainabilityPoints,
        streak: u.currentStreak,
      })),
      departments: departmentLeaderboard.map((d, idx) => ({ rank: idx + 1, ...d })),
      institutions: institutionLeaderboard.map((i, idx) => ({ rank: idx + 1, ...i })),
    };
  }

  createChallenge(user: RequestUser, dto: CreateChallengeDto) {
    return this.prisma.challenge.create({
      data: {
        institutionId: user.role === UserRole.INSTITUTION_ADMIN ? user.institutionId : null,
        title: dto.title.trim(),
        description: dto.description.trim(),
        frequency: dto.frequency,
        targetCount: dto.targetCount,
        pointsReward: dto.pointsReward,
        status: ChallengeLifecycleStatus.ACTIVE,
        verificationRule: dto.verificationRule ?? 'ACTIVITY_OR_CHECKIN',
        startsAt: new Date(dto.startsAt),
        endsAt: new Date(dto.endsAt),
      },
    });
  }

  async updateChallenge(id: string, dto: UpdateChallengeDto, user: RequestUser) {
    const ch = await this.prisma.challenge.findUnique({ where: { id } });
    if (!ch) throw new NotFoundException('Challenge not found');
    if (
      user.role === UserRole.INSTITUTION_ADMIN &&
      ch.institutionId !== user.institutionId
    ) {
      throw new ForbiddenException('Cannot modify another institution challenge');
    }
    return this.prisma.challenge.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
      },
    });
  }
}
