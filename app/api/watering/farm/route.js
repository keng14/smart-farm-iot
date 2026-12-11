import { db } from '../../../../lib/db.js';
import { can } from '../../../../lib/auth.js';
import { DEFAULT_FARM, validFarm } from '../../../../lib/watering.js';
import { saveFarm } from '../../../../lib/wateringStore.js';
import { currentUser, deny, bad, body } from '../../../../lib/session.js';

// Farm location, water price and rain rules: owner only.
export async function PUT(req) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  const f = await body(req);
  if (!validFarm(f)) return bad('badFarm');
  saveFarm(db(), Object.fromEntries(Object.keys(DEFAULT_FARM).map((k) => [k, f[k]])));
  return Response.json({ ok: true });
}
