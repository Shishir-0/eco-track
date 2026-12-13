import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NotificationType } from '@prisma/client';
import { CurrentUser, RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AchievementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async listWithUserStatus(userId: string) {
    const [all, unlocked] = await Promise.all([
      this.prisma.achievement.findMany({ orderBy: { criteriaThreshold: 'asc' } }),
      this.prisma.userAchievement.findMany({ where: { userId } }),
    ]);
    const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u]));
    return all.map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.id),
      awardedAt: unlockedMap.get(a.id)?.awardedAt ?? null,
    }));
  }

  async evaluateAndAward(userId: string) {
    const [user, achievements, existing, completedChallenges, adoptionsCount] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.achievement.findMany(),
      this.prisma.userAchievement.findMany({ where: { userId } }),
      this.prisma.userChallenge.count({ where: { userId, status: 'COMPLETED' } }),
      this.prisma.userAlternative.count({ where: { userId, status: 'ADOPTED' } }),
    ]);

    if (!user) return [];
    const alreadyOwned = new Set(existing.map((e) => e.achievementId));
    const newlyAwarded: string[] = [];

    for (const ach of achievements) {
      if (alreadyOwned.has(ach.id)) continue;

      let qualified = false;
      if (ach.criteriaType === 'POINTS' && user.sustainabilityPoints >= ach.criteriaThreshold) {
        qualified = true;
      } else if (ach.criteriaType === 'STREAK' && user.longestStreak >= ach.criteriaThreshold) {
        qualified = true;
      } else if (ach.criteriaType === 'CHALLENGES' && completedChallenges >= ach.criteriaThreshold) {
        qualified = true;
      } else if (ach.criteriaType === 'ADOPTIONS' && adoptionsCount >= ach.criteriaThreshold) {
        qualified = true;
      }

      if (qualified) {
        await this.prisma.$transaction(async (tx) => {
          await tx.userAchievement.create({
            data: { userId, achievementId: ach.id },
          });
          if (ach.pointsBonus > 0) {
            await tx.user.update({
              where: { id: userId },
              data: { sustainabilityPoints: { increment: ach.pointsBonus } },
            });
          }
        });

        await this.notificationsService.dispatch({
          userId,
          type: NotificationType.ACHIEVEMENT_UNLOCKED,
          title: `Achievement Unlocked: ${ach.title}`,
          message: ach.description,
          metadata: { achievementId: ach.id, pointsBonus: ach.pointsBonus },
        });
        newlyAwarded.push(ach.id);
      }
    }

    return newlyAwarded;
  }
}

@ApiTags('Achievements')
@ApiBearerAuth()
@Controller('achievements')
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  @ApiOperation({ summary: 'List all sustainability achievements and user unlock status' })
  list(@CurrentUser() user: RequestUser) {
    return this.achievementsService.listWithUserStatus(user.id);
  }
}

@Module({
  controllers: [AchievementsController],
  providers: [AchievementsService],
  exports: [AchievementsService],
})
export class AchievementsModule {}
