import { db } from '../../../../lib/db.js';
import { can, listUsers } from '../../../../lib/auth.js';
import { currentUser, deny, bad } from '../../../../lib/session.js';

export async function DELETE(_req, { params }) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id === me.id) return bad('cannotRemove'); // owner can't lock themselves out
  db().prepare('DELETE FROM users WHERE id = ?').run(id);
  return Response.json(listUsers(db()));
}
