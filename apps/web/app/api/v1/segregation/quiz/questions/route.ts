import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { prisma } from '@/lib/server/prisma';

export async function GET(req: NextRequest) {
  try {
    await requireAuth(req);
    const questions = await prisma.segregationQuizQuestion.findMany({
      where: { isActive: true },
      select: { id: true, question: true, options: true, wasteStream: true },
    });
    return jsonOk(questions);
  } catch (err) {
    return handleRouteError(err, '/api/v1/segregation/quiz/questions');
  }
}
