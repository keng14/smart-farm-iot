import { db } from '../../../../lib/db.js';
import { can, visiblePlots } from '../../../../lib/auth.js';
import { readFarm } from '../../../../lib/wateringStore.js';
import { harvestPlanting, deletePlanting, listPlantings, today } from '../../../../lib/calendar.js';
import { currentUser, deny } from '../../../../lib/session.js';

// PATCH = harvested (kept for the record), DELETE = entered by mistake.
async function change(params, fn) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'settings')) return deny(403);
  const day = today(Date.now(), readFarm(db()).tz);
  fn(Number((await params).id), day);
  return Response.json(listPlantings(db(), visiblePlots(me), day));
}
export const PATCH = (_req, { params }) => change(params, (id, day) => harvestPlanting(db(), id, day));
export const DELETE = (_req, { params }) => change(params, (id) => deletePlanting(db(), id));
