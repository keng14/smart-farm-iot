import { db } from '../../../../../lib/db.js';
import { can } from '../../../../../lib/auth.js';
import { currentUser, deny } from '../../../../../lib/session.js';

export async function DELETE(_req, { params }) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'settings')) return deny(403);
  db().prepare('DELETE FROM schedules WHERE id = ?').run(Number((await params).id));
  return Response.json({ ok: true });
}
