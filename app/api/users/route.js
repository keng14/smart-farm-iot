import { db } from '../../../lib/db.js';
import { can, listUsers, checkNewUser, createUser } from '../../../lib/auth.js';
import { currentUser, deny, bad, body } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  return Response.json(listUsers(db()));
}

export async function POST(req) {
  const me = await currentUser();
  if (!me) return deny();
  if (!can(me, 'users')) return deny(403);
  const u = await body(req);
  const err = checkNewUser(u);
  if (err) return bad(err);
  try {
    createUser(db(), u);
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return bad('usernameTaken');
    throw e;
  }
  return Response.json(listUsers(db()));
}
