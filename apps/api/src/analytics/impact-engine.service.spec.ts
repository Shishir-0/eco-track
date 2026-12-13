import { PlasticCategory } from '@prisma/client';
import { ImpactEngineService } from './impact-engine.service';
import { PrismaService } from '../common/prisma/prisma.service';

describe('ImpactEngineService (Environmental Calculations)', () => {
  let service: ImpactEngineService;

  beforeEach(() => {
    service = new ImpactEngineService({} as PrismaService);
  });

  it('calculates W = Σ(Qi × Mi) using snapshotted unitWeightGrams', () => {
    const result = service.computePlasticWeightAndCount([
      {
        quantity: 3,
        unitWeightGrams: 18.5,
        totalWeightGrams: 55.5,
        product: { category: PlasticCategory.BOTTLES },
      },
      {
        quantity: 2,
        unitWeightGrams: 4.5,
        totalWeightGrams: 9.0,
        product: { category: PlasticCategory.SNACK_WRAPPERS },
      },
    ]);

    expect(result.totalItems).toBe(5);
    expect(result.totalWeightGrams).toBe(64.5);
    expect(result.categoryBreakdown).toHaveLength(2);
    expect(result.categoryBreakdown[0].category).toBe(PlasticCategory.BOTTLES);
    expect(result.categoryBreakdown[0].percentage).toBeCloseTo(86.0, 1);
  });

  it('computes R = ((B - C) / B) × 100 and avoided plastic accurately', () => {
    const res = service.computeReductionAndAvoided(500, 325, 'Last 7 days');
    expect(res.reductionPercentage.value).toBe(35);
    expect(res.avoidedPlasticGrams.value).toBe(175);
    expect(res.reductionPercentage.verificationStatus).toBe('ESTIMATED');
  });

  it('handles missing baseline and zero denominators safely without NaN/Infinity', () => {
    const missing = service.computeReductionAndAvoided(null, 200, 'Last 7 days');
    expect(missing.reductionPercentage.value).toBeNull();
    expect(missing.avoidedPlasticGrams.value).toBeNull();

    const zeroBase = service.computeReductionAndAvoided(0, 200, 'Last 7 days');
    expect(zeroBase.reductionPercentage.value).toBeNull();
    expect(zeroBase.avoidedPlasticGrams.value).toBeNull();
  });

  it('caps avoided plastic at 0 when current consumption exceeds baseline', () => {
    const res = service.computeReductionAndAvoided(200, 300, 'Last 7 days');
    expect(res.reductionPercentage.value).toBe(-50);
    expect(res.avoidedPlasticGrams.value).toBe(0);
  });
});
