import { db } from '../../../../lib/db.js';
import { visiblePlots } from '../../../../lib/auth.js';
import { readFarm, waterNow } from '../../../../lib/wateringStore.js';
import { currentUser, deny, bad, body } from '../../../../lib/session.js';

// Anyone may water a plot they can see, workers included.
export async function POST(req) {
  const me = await currentUser();
  if (!me) return deny();
  const { plot, minutes } = await body(req);
  if (!visiblePlots(me).includes(plot)) return deny(403);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) return bad('badMinutes');
  waterNow(db(), plot, minutes, me, readFarm(db()));
  return Response.json({ ok: true });
}
