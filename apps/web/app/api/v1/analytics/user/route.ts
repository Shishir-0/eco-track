import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { handleRouteError, jsonOk } from '@/lib/server/http';
import { getUserImpactDashboard } from '@/lib/server/impact-engine';
import { parseDaysParam } from '../../_lib/scope';

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const days = parseDaysParam(req.nextUrl.searchParams.get('days'));
    const data = await getUserImpactDashboard(user.id, days);
    return jsonOk(data);
  } catch (err) {
    return handleRouteError(err, '/api/v1/analytics/user');
  }
}
