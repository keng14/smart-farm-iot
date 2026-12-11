import { db } from '../../../../lib/db.js';
import { userCount, checkNewUser, createUser, login } from '../../../../lib/auth.js';
import { setSession, bad, deny, body } from '../../../../lib/session.js';

// Creates the first account (the owner). Closed once any user exists.
export async function POST(req) {
  if (userCount(db()) > 0) return deny(403);
  const { username, name, password } = await body(req);
  const u = { username, name, password, role: 'owner', plots: [] };
  const err = checkNewUser(u);
  if (err) return bad(err);
  createUser(db(), u);
  const s = login(db(), username, password);
  await setSession(s);
  return Response.json({ user: s.user });
}
