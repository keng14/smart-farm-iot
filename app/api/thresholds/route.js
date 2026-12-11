import { db } from '../../../lib/db.js';
import { can } from '../../../lib/auth.js';
import { DEFAULT_THRESHOLDS, validThresholds } from '../../../lib/status.js';
import { currentUser, deny, bad, body } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';
const read = () => JSON.parse(db().prepare("SELECT value FROM settings WHERE key = 'thresholds'").get()?.value ?? 'null') ?? DEFAULT_THRESHOLDS;

export async function GET() {
  if (!(await currentUser())) return deny();
  return Response.json(read());
}

export async function PUT(req) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'settings')) return deny(403);
  const th = await body(req);
  if (!validThresholds(th)) return bad('badThresholds');
  const clean = Object.fromEntries(Object.keys(DEFAULT_THRESHOLDS).map((k) => [k, { low: th[k].low, high: th[k].high }]));
  db().prepare("INSERT INTO settings (key, value) VALUES ('thresholds', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(clean));
  return Response.json(clean);
}
