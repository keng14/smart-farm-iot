import { PLOTS, history } from '../../../lib/sim.js';
import { visiblePlots } from '../../../lib/auth.js';
import { currentUser, deny } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await currentUser();
  if (!me) return deny();
  const allowed = visiblePlots(me);
  const now = Date.now();
  return Response.json(
    PLOTS.filter((p) => allowed.includes(p.id)).map((p) => {
      const h = history(p, now);
      return { id: p.id, name: p.name, area: p.area, latest: h.at(-1), history: h };
    })
  );
}
