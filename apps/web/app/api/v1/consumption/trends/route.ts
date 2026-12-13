import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { getUserImpactDashboard } from '@/lib/server/impact-engine';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const days = Math.min(365, Math.max(7, Number(req.nextUrl.searchParams.get('days')) || 30));
    const dashboard = await getUserImpactDashboard(user.id, days);
    return jsonOk({
      days,
      dailyTrends: dashboard.charts.dailyTrends,
      categoryBreakdown: dashboard.charts.categoryBreakdown,
      previousWeekWeightGrams: dashboard.metrics.previousWeekWeightGrams,
      currentWeekWeightGrams: dashboard.metrics.weeklyWeightGrams.value,
    });
  } catch (err) {
    return handleRouteError(err, '/api/v1/consumption/trends');
  }
}
