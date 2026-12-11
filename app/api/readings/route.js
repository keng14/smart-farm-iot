import { PLOTS, history } from '../../../lib/sim.js';
import { visiblePlots } from '../../../lib/auth.js';
import { db } from '../../../lib/db.js';
import { realHistory, listDevices } from '../../../lib/devices.js';
import { currentUser, deny } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

// Real readings from a plot's ESP32 when it has sent any in the last 24 h, simulated otherwise.
export async function GET() {
  const me = await currentUser();
  if (!me) return deny();
  const allowed = visiblePlots(me);
  const now = Date.now(), devices = listDevices(db(), now);
  return Response.json(
    PLOTS.filter((p) => allowed.includes(p.id)).map((p) => {
      const real = realHistory(db(), p.id, now);
      const h = real ?? history(p, now);
      const board = devices.filter((d) => d.plot === p.id);
      return { id: p.id, name: p.name, area: p.area, latest: h.at(-1), history: h, source: real ? 'device' : 'sim', online: board.length ? board.some((d) => d.online) : null };
    })
  );
}
