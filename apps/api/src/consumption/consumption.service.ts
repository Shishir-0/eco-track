import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ImpactEngineService } from '../analytics/impact-engine.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { ConsumptionQueryDto, CreateConsumptionDto, UpdateConsumptionDto } from './dto/consumption.dto';

@Injectable()
export class ConsumptionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly impactEngine: ImpactEngineService,
  ) {}

  private validateConsumedAt(dateStr: string): Date {
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('Invalid consumption date');
    }
    // Allow slight clock skew up to 5 minutes, reject future dates
    if (date.getTime() > Date.now() + 5 * 60 * 1000) {
      throw new BadRequestException('Consumption date cannot be in the future');
    }
    return date;
  }

  async create(user: RequestUser, dto: CreateConsumptionDto) {
    const consumedAt = this.validateConsumedAt(dto.consumedAt);
    const product = await this.prisma.plasticProduct.findFirst({
      where: { id: dto.productId, isActive: true },
    });
    if (!product) {
      throw new NotFoundException('Plastic product not found or inactive');
    }

    const unitWeightGrams = product.estimatedWeightGrams;
    const totalWeightGrams = Number((dto.quantity * unitWeightGrams).toFixed(2));

    const log = await this.prisma.$transaction(async (tx) => {
      const created = await tx.consumptionLog.create({
        data: {
          userId: user.id,
          institutionId: user.institutionId,
          departmentId: user.departmentId,
          productId: product.id,
          quantity: dto.quantity,
          unitWeightGrams,
          totalWeightGrams,
          consumedAt,
          notes: dto.notes?.trim() || null,
        },
        include: { product: true },
      });

      // Update daily tracking streak cleanly on backend
      const dbUser = await tx.user.findUnique({ where: { id: user.id } });
      if (dbUser) {
        const today = new Date().toISOString().slice(0, 10);
        const lastDay = dbUser.lastActivityDate?.toISOString().slice(0, 10) ?? null;
        let nextStreak = dbUser.currentStreak;
        if (lastDay !== today) {
          const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
          nextStreak = lastDay === yesterday ? dbUser.currentStreak + 1 : 1;
          await tx.user.update({
            where: { id: user.id },
            data: {
              currentStreak: nextStreak,
              longestStreak: Math.max(dbUser.longestStreak, nextStreak),
              lastActivityDate: new Date(),
              sustainabilityPoints: { increment: 5 },
            },
          });
        }
      }

      return created;
    });

    return log;
  }

  async findAll(user: RequestUser, query: ConsumptionQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ConsumptionLogWhereInput = {
      userId: user.id,
      deletedAt: null,
      ...(query.category ? { product: { category: query.category } } : {}),
      ...(query.search
        ? {
            OR: [
              { product: { name: { contains: query.search, mode: 'insensitive' } } },
              { notes: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.startDate || query.endDate
        ? {
            consumedAt: {
              ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
              ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.consumptionLog.findMany({
        where,
        include: { product: true },
        orderBy: { consumedAt: query.sortOrder ?? 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.consumptionLog.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getSummary(userId: string) {
    const now = new Date();
    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const weekAgo = new Date(now.getTime() - 7 * 86400000);
    const monthAgo = new Date(now.getTime() - 30 * 86400000);

    const [dailyLogs, weeklyLogs, monthlyLogs] = await Promise.all([
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: startOfToday } },
        include: { product: true },
      }),
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: weekAgo } },
        include: { product: true },
      }),
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: monthAgo } },
        include: { product: true },
      }),
    ]);

    return {
      daily: this.impactEngine.computePlasticWeightAndCount(dailyLogs),
      weekly: this.impactEngine.computePlasticWeightAndCount(weeklyLogs),
      monthly: this.impactEngine.computePlasticWeightAndCount(monthlyLogs),
      methodologyNote: 'All weights are computed as W = Σ(Qi × Mi) from snapshotted product estimates.',
    };
  }

  async getTrends(userId: string, days = 30) {
    const dashboard = await this.impactEngine.getUserImpactDashboard(userId, days);
    return {
      days,
      dailyTrends: dashboard.charts.dailyTrends,
      categoryBreakdown: dashboard.charts.categoryBreakdown,
      previousWeekWeightGrams: dashboard.metrics.previousWeekWeightGrams,
      currentWeekWeightGrams: dashboard.metrics.weeklyWeightGrams.value,
    };
  }

  async update(user: RequestUser, id: string, dto: UpdateConsumptionDto) {
    const existing = await this.prisma.consumptionLog.findFirst({
      where: { id, deletedAt: null },
      include: { product: true },
    });
    if (!existing) {
      throw new NotFoundException('Consumption record not found');
    }
    if (existing.userId !== user.id) {
      throw new ForbiddenException('You can only edit your own consumption logs');
    }

    let product = existing.product;
    let unitWeightGrams = existing.unitWeightGrams;

    if (dto.productId && dto.productId !== existing.productId) {
      const nextProd = await this.prisma.plasticProduct.findFirst({
        where: { id: dto.productId, isActive: true },
      });
      if (!nextProd) {
        throw new NotFoundException('Selected product not found');
      }
      product = nextProd;
      unitWeightGrams = nextProd.estimatedWeightGrams;
    }

    const quantity = dto.quantity ?? existing.quantity;
    const consumedAt = dto.consumedAt ? this.validateConsumedAt(dto.consumedAt) : existing.consumedAt;
    const totalWeightGrams = Number((quantity * unitWeightGrams).toFixed(2));

    return this.prisma.consumptionLog.update({
      where: { id },
      data: {
        productId: product.id,
        quantity,
        unitWeightGrams,
        totalWeightGrams,
        consumedAt,
        notes: dto.notes !== undefined ? dto.notes.trim() || null : existing.notes,
      },
      include: { product: true },
    });
  }

  async softDelete(user: RequestUser, id: string) {
    const existing = await this.prisma.consumptionLog.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Consumption record not found');
    }
    if (existing.userId !== user.id) {
      throw new ForbiddenException('You can only delete your own consumption logs');
    }

    await this.prisma.consumptionLog.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { message: 'Consumption record deleted' };
  }
}
