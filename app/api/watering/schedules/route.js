import { db } from '../../../../lib/db.js';
import { can } from '../../../../lib/auth.js';
import { PLOTS } from '../../../../lib/sim.js';
import { validSchedule } from '../../../../lib/watering.js';
import { addSchedule } from '../../../../lib/wateringStore.js';
import { currentUser, deny, bad, body } from '../../../../lib/session.js';

export async function POST(req) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'settings')) return deny(403);
  const s = await body(req);
  if (!validSchedule(s, PLOTS.map((p) => p.id))) return bad('badSchedule');
  addSchedule(db(), s);
  return Response.json({ ok: true });
}
