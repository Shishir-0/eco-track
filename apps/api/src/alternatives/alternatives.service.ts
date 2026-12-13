import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AdoptionStatus, PlasticCategory } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  AdoptAlternativeDto,
  CreateAlternativeDto,
  UpdateAdoptionDto,
  UpdateAlternativeDto,
} from './dto/alternatives.dto';

@Injectable()
export class AlternativesService {
  constructor(private readonly prisma: PrismaService) {}

  async listAlternatives(category?: PlasticCategory, search?: string) {
    return this.prisma.alternative.findMany({
      where: {
        isActive: true,
        ...(category ? { targetCategory: category } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ targetCategory: 'asc' }, { name: 'asc' }],
    });
  }

  /**
   * Recommendation algorithm:
   * 1. Fetch recent consumption records (last 30 days)
   * 2. Group consumption by category and compute frequency + weight
   * 3. Fetch catalogue alternatives and user's current adoptions
   * 4. Prioritize alternatives in high-frequency categories that are NOT already adopted
   */
  async getRecommendations(userId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
    const [recentLogs, alternatives, userAdoptions] = await Promise.all([
      this.prisma.consumptionLog.findMany({
        where: { userId, deletedAt: null, consumedAt: { gte: thirtyDaysAgo } },
        include: { product: true },
      }),
      this.prisma.alternative.findMany({ where: { isActive: true } }),
      this.prisma.userAlternative.findMany({ where: { userId } }),
    ]);

    const categoryFrequency = new Map<PlasticCategory, { count: number; weightGrams: number }>();
    for (const log of recentLogs) {
      const prev = categoryFrequency.get(log.product.category) ?? { count: 0, weightGrams: 0 };
      prev.count += log.quantity;
      prev.weightGrams += log.totalWeightGrams;
      categoryFrequency.set(log.product.category, prev);
    }

    const adoptionMap = new Map(userAdoptions.map((a) => [a.alternativeId, a]));

    const ranked = alternatives
      .map((alt) => {
        const usage = categoryFrequency.get(alt.targetCategory) ?? { count: 0, weightGrams: 0 };
        const existingAdoption = adoptionMap.get(alt.id);
        const isAdopted = existingAdoption?.status === AdoptionStatus.ADOPTED;

        // Higher score for non-adopted alternatives matching high consumption categories
        const score = (isAdopted ? -10000 : 0) + usage.count * 10 + usage.weightGrams * 0.1;

        return {
          alternative: alt,
          adoptionStatus: existingAdoption?.status ?? null,
          adoptionId: existingAdoption?.id ?? null,
          matchedCategoryCount: usage.count,
          matchedCategoryWeightGrams: Number(usage.weightGrams.toFixed(1)),
          reason:
            usage.count > 0
              ? `Based on ${usage.count} logged ${alt.targetCategory.toLowerCase().replace(/_/g, ' ')} items in the last 30 days`
              : 'General sustainable habit alternative',
          score,
        };
      })
      .sort((a, b) => b.score - a.score);

    return {
      recommendations: ranked.filter((r) => r.adoptionStatus !== AdoptionStatus.ADOPTED),
      allRanked: ranked,
      methodologyNote:
        'Adopting an alternative records habit intent; avoided plastic is measured strictly against logged consumption baseline changes.',
    };
  }

  async adoptOrTrack(userId: string, dto: AdoptAlternativeDto) {
    const alternative = await this.prisma.alternative.findFirst({
      where: { id: dto.alternativeId, isActive: true },
    });
    if (!alternative) {
      throw new NotFoundException('Sustainable alternative not found');
    }

    const status = dto.status ?? AdoptionStatus.ADOPTED;
    return this.prisma.userAlternative.upsert({
      where: {
        userId_alternativeId: {
          userId,
          alternativeId: dto.alternativeId,
        },
      },
      update: {
        status,
        adoptedAt: status === AdoptionStatus.ADOPTED ? new Date() : null,
        notes: dto.notes?.trim() || null,
      },
      create: {
        userId,
        alternativeId: dto.alternativeId,
        status,
        adoptedAt: status === AdoptionStatus.ADOPTED ? new Date() : null,
        notes: dto.notes?.trim() || null,
      },
      include: { alternative: true },
    });
  }

  async listUserAdoptions(userId: string) {
    return this.prisma.userAlternative.findMany({
      where: { userId },
      include: { alternative: true },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async updateAdoption(userId: string, id: string, dto: UpdateAdoptionDto) {
    const record = await this.prisma.userAlternative.findUnique({ where: { id } });
    if (!record) {
      throw new NotFoundException('Adoption record not found');
    }
    if (record.userId !== userId) {
      throw new ForbiddenException('Cannot modify another user adoption record');
    }
    return this.prisma.userAlternative.update({
      where: { id },
      data: {
        status: dto.status,
        adoptedAt: dto.status === AdoptionStatus.ADOPTED ? record.adoptedAt ?? new Date() : null,
        notes: dto.notes !== undefined ? dto.notes.trim() || null : record.notes,
      },
      include: { alternative: true },
    });
  }

  createAlternative(dto: CreateAlternativeDto) {
    return this.prisma.alternative.create({
      data: {
        name: dto.name.trim(),
        targetCategory: dto.targetCategory,
        description: dto.description.trim(),
        environmentalBenefit: dto.environmentalBenefit.trim(),
        estimatedCostRange: dto.estimatedCostRange?.trim() || null,
        imageUrl: dto.imageUrl?.trim() || null,
      },
    });
  }

  async updateAlternative(id: string, dto: UpdateAlternativeDto) {
    const existing = await this.prisma.alternative.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Alternative not found');
    }
    return this.prisma.alternative.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.targetCategory !== undefined ? { targetCategory: dto.targetCategory } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.environmentalBenefit !== undefined
          ? { environmentalBenefit: dto.environmentalBenefit.trim() }
          : {}),
        ...(dto.estimatedCostRange !== undefined ? { estimatedCostRange: dto.estimatedCostRange } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }
}
