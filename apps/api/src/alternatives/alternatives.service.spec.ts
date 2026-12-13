import { AdoptionStatus, PlasticCategory } from '@prisma/client';
import { AlternativesService } from './alternatives.service';
import { PrismaService } from '../common/prisma/prisma.service';

describe('AlternativesService (Recommendation Ranking Engine)', () => {
  it('ranks non-adopted alternatives in highest-frequency categories first', async () => {
    const mockPrisma = {
      consumptionLog: {
        findMany: jest.fn().mockResolvedValue([
          { quantity: 8, totalWeightGrams: 148, product: { category: PlasticCategory.BOTTLES } },
          { quantity: 2, totalWeightGrams: 16, product: { category: PlasticCategory.CARRY_BAGS } },
        ]),
      },
      alternative: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'alt-bag',
            name: 'Cloth Tote Bag',
            targetCategory: PlasticCategory.CARRY_BAGS,
            description: 'Reusable cloth bag',
            environmentalBenefit: 'Replaces single-use bags',
            estimatedCostRange: '₹150',
            isActive: true,
          },
          {
            id: 'alt-bottle',
            name: 'Steel Bottle',
            targetCategory: PlasticCategory.BOTTLES,
            description: 'Reusable steel bottle',
            environmentalBenefit: 'Replaces PET bottles',
            estimatedCostRange: '₹500',
            isActive: true,
          },
        ]),
      },
      userAlternative: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaService;

    const service = new AlternativesService(mockPrisma);
    const result = await service.getRecommendations('user-1');

    expect(result.recommendations).toHaveLength(2);
    expect(result.recommendations[0].alternative.id).toBe('alt-bottle');
    expect(result.recommendations[0].matchedCategoryCount).toBe(8);
  });

  it('excludes already adopted alternatives from active recommendations', async () => {
    const mockPrisma = {
      consumptionLog: {
        findMany: jest.fn().mockResolvedValue([
          { quantity: 10, totalWeightGrams: 185, product: { category: PlasticCategory.BOTTLES } },
        ]),
      },
      alternative: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'alt-bottle',
            name: 'Steel Bottle',
            targetCategory: PlasticCategory.BOTTLES,
            description: 'Reusable steel bottle',
            environmentalBenefit: 'Replaces PET bottles',
            estimatedCostRange: '₹500',
            isActive: true,
          },
          {
            id: 'alt-cup',
            name: 'Travel Mug',
            targetCategory: PlasticCategory.DISPOSABLE_CUPS,
            description: 'Reusable mug',
            environmentalBenefit: 'Replaces disposable cups',
            estimatedCostRange: '₹400',
            isActive: true,
          },
        ]),
      },
      userAlternative: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'ua-1', alternativeId: 'alt-bottle', status: AdoptionStatus.ADOPTED },
        ]),
      },
    } as unknown as PrismaService;

    const service = new AlternativesService(mockPrisma);
    const result = await service.getRecommendations('user-1');

    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0].alternative.id).toBe('alt-cup');
  });
});
