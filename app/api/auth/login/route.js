import { db } from '../../../../lib/db.js';
import { login } from '../../../../lib/auth.js';
import { setSession, body } from '../../../../lib/session.js';

// shortcut: no rate limit on failed logins yet, add one before exposing the app publicly
export async function POST(req) {
  const { username, password } = await body(req);
  const s = login(db(), username, password);
  if (!s) return Response.json({ error: 'badLogin' }, { status: 401 });
  await setSession(s);
  return Response.json({ user: s.user });
}
