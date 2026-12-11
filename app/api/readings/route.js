import { PLOTS, history } from '../../../lib/sim.js';

export const dynamic = 'force-dynamic';

export function GET() {
  const now = Date.now();
  return Response.json(
    PLOTS.map((p) => {
      const h = history(p, now);
      return { id: p.id, name: p.name, area: p.area, latest: h.at(-1), history: h };
    })
  );
}
