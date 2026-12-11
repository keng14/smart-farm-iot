import { db } from '../../../lib/db.js';
import { can, visiblePlots } from '../../../lib/auth.js';
import { PLOTS } from '../../../lib/sim.js';
import { readFarm } from '../../../lib/wateringStore.js';
import { validPlanting, addPlanting, listPlantings, today } from '../../../lib/calendar.js';
import { currentUser, deny, bad, body } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';
const day = () => today(Date.now(), readFarm(db()).tz);

export async function GET() {
  const me = await currentUser();
  if (!me) return deny();
  return Response.json(listPlantings(db(), visiblePlots(me), day()));
}

export async function POST(req) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'settings')) return deny(403);
  const p = await body(req);
  if (!validPlanting(p, PLOTS.map((x) => x.id), day())) return bad('badPlanting');
  addPlanting(db(), p);
  return Response.json(listPlantings(db(), visiblePlots(me), day()));
}
