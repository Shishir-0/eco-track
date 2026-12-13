import { Injectable, NotFoundException } from '@nestjs/common';
import { WasteStream } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { PredictWasteImageDto, SubmitQuizDto } from './dto/segregation.dto';

@Injectable()
export class SegregationService {
  constructor(private readonly prisma: PrismaService) {}

  async listGuides(wasteStream?: WasteStream, jurisdiction?: string) {
    return this.prisma.segregationGuide.findMany({
      where: {
        ...(wasteStream ? { wasteStream } : {}),
        ...(jurisdiction ? { jurisdiction } : {}),
      },
      orderBy: [{ wasteStream: 'asc' }, { itemName: 'asc' }],
    });
  }

  async searchGuides(query: string) {
    const q = query.trim();
    if (!q) {
      return this.listGuides();
    }
    return this.prisma.segregationGuide.findMany({
      where: {
        OR: [
          { itemName: { contains: q, mode: 'insensitive' } },
          { materialType: { contains: q, mode: 'insensitive' } },
          { disposalInstructions: { contains: q, mode: 'insensitive' } },
        ],
      },
      orderBy: { itemName: 'asc' },
    });
  }

  async getGuide(id: string) {
    const guide = await this.prisma.segregationGuide.findUnique({ where: { id } });
    if (!guide) {
      throw new NotFoundException('Segregation guide not found');
    }
    return guide;
  }

  async getQuizQuestions() {
    const questions = await this.prisma.segregationQuizQuestion.findMany({
      where: { isActive: true },
      select: {
        id: true,
        question: true,
        options: true,
        wasteStream: true,
      },
    });
    return questions;
  }

  async submitQuiz(userId: string, dto: SubmitQuizDto) {
    const questions = await this.prisma.segregationQuizQuestion.findMany({
      where: { id: { in: dto.answers.map((a) => a.questionId) }, isActive: true },
    });
    const questionMap = new Map(questions.map((q) => [q.id, q]));

    let score = 0;
    const feedback = dto.answers.map((ans) => {
      const q = questionMap.get(ans.questionId);
      if (!q) {
        return { questionId: ans.questionId, correct: false, explanation: 'Question unavailable' };
      }
      const correct = q.correctIndex === ans.selectedIndex;
      if (correct) score += 1;
      return {
        questionId: q.id,
        correct,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    });

    // Award points at most once per day for passing (>= 70%) to prevent farming exploits
    const totalCount = Math.max(1, dto.answers.length);
    const passed = score / totalCount >= 0.7;
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    const priorPassingToday = await this.prisma.segregationQuizAttempt.count({
      where: { userId, createdAt: { gte: todayStart }, pointsEarned: { gt: 0 } },
    });

    const pointsEarned = passed && priorPassingToday === 0 ? 25 : 0;

    await this.prisma.$transaction(async (tx) => {
      await tx.segregationQuizAttempt.create({
        data: {
          userId,
          score,
          totalCount: dto.answers.length,
          pointsEarned,
        },
      });
      if (pointsEarned > 0) {
        await tx.user.update({
          where: { id: userId },
          data: { sustainabilityPoints: { increment: pointsEarned } },
        });
      }
    });

    return {
      score,
      totalCount: dto.answers.length,
      passed,
      pointsEarned,
      feedback,
    };
  }

  async predictFromHint(dto: PredictWasteImageDto) {
    const text = dto.filenameOrHint.toLowerCase();
    let predictedStream: WasteStream = WasteStream.DRY;
    let suggestedMaterial = 'Mixed Plastic / Packaging';
    let confidence = 0.62;
    let warning =
      'AI-assisted prediction only. Does NOT confirm local municipal or campus recycling acceptance. Inspect resin code and contamination before sorting.';

    if (text.includes('bottle') || text.includes('pet') || text.includes('water')) {
      predictedStream = WasteStream.DRY;
      suggestedMaterial = 'PET (#1) Plastic Bottle';
      confidence = 0.84;
    } else if (text.includes('wrapper') || text.includes('chip') || text.includes('snack') || text.includes('mlp')) {
      predictedStream = WasteStream.DRY;
      suggestedMaterial = 'Multi-Layer Packaging (MLP)';
      confidence = 0.78;
      warning =
        'Prediction: Multi-layer snack wrappers belong in Dry Waste, though mechanical recycling acceptance varies by local Material Recovery Facility (MRF).';
    } else if (text.includes('food') || text.includes('peel') || text.includes('organic') || text.includes('wet')) {
      predictedStream = WasteStream.WET;
      suggestedMaterial = 'Organic / Food Residue';
      confidence = 0.81;
    } else if (text.includes('diaper') || text.includes('sanitary') || text.includes('pad') || text.includes('mask')) {
      predictedStream = WasteStream.SANITARY;
      suggestedMaterial = 'Sanitary / Hygiene Waste';
      confidence = 0.83;
    } else if (text.includes('battery') || text.includes('bulb') || text.includes('ewaste') || text.includes('chemical')) {
      predictedStream = WasteStream.SPECIAL_CARE;
      suggestedMaterial = 'Hazardous / E-Waste';
      confidence = 0.86;
    }

    const matchingGuides = await this.prisma.segregationGuide.findMany({
      where: { wasteStream: predictedStream },
      take: 3,
    });

    return {
      isPrediction: true,
      disclaimer: warning,
      predictedStream,
      suggestedMaterial,
      confidence,
      allowManualCorrection: true,
      relatedGuides: matchingGuides,
    };
  }
}
