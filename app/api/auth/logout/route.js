import { cookies } from 'next/headers';
import { db } from '../../../../lib/db.js';
import { logout } from '../../../../lib/auth.js';
import { COOKIE } from '../../../../lib/session.js';

export async function POST() {
  const jar = await cookies();
  logout(db(), jar.get(COOKIE)?.value);
  jar.delete(COOKIE);
  return Response.json({ ok: true });
}
