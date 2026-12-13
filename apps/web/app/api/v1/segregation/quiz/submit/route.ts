import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

const schema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      selectedIndex: z.coerce.number().int().min(0),
    }),
  ),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = schema.parse(await req.json());
    const questions = await prisma.segregationQuizQuestion.findMany({
      where: { id: { in: body.answers.map((a) => a.questionId) }, isActive: true },
    });
    const questionMap = new Map(questions.map((q) => [q.id, q]));

    let score = 0;
    const feedback = body.answers.map((ans) => {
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

    const totalCount = Math.max(1, body.answers.length);
    const passed = score / totalCount >= 0.7;
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    const priorPassingToday = await prisma.segregationQuizAttempt.count({
      where: { userId: user.id, createdAt: { gte: todayStart }, pointsEarned: { gt: 0 } },
    });
    const pointsEarned = passed && priorPassingToday === 0 ? 25 : 0;

    await prisma.$transaction(async (tx) => {
      await tx.segregationQuizAttempt.create({
        data: { userId: user.id, score, totalCount: body.answers.length, pointsEarned },
      });
      if (pointsEarned > 0) {
        await tx.user.update({
          where: { id: user.id },
          data: { sustainabilityPoints: { increment: pointsEarned } },
        });
      }
    });

    return jsonOk({
      score,
      totalCount: body.answers.length,
      passed,
      pointsEarned,
      feedback,
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/segregation/quiz/submit');
  }
}
