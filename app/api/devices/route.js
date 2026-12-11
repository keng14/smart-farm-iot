import { db } from '../../../lib/db.js';
import { can } from '../../../lib/auth.js';
import { PLOTS } from '../../../lib/sim.js';
import { createDevice, listDevices, validDevice } from '../../../lib/devices.js';
import { currentUser, deny, bad, body } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

// Boards: the owner adds and removes them; everyone else only sees their state on the dashboard.
export async function GET() {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  return Response.json(listDevices(db()));
}

export async function POST(req) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  const d = await body(req);
  if (!validDevice(d, PLOTS.map((p) => p.id))) return bad('badDevice');
  const { key } = createDevice(db(), { name: d.name.trim(), plot: d.plot });
  return Response.json({ key, devices: listDevices(db()) });
}
