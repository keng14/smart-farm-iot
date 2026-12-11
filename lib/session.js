import { cookies } from 'next/headers';
import { db } from './db.js';
import { userForToken } from './auth.js';

export const COOKIE = 'farm_session';

export async function currentUser() {
  return userForToken(db(), (await cookies()).get(COOKIE)?.value);
}

export async function setSession({ token, maxAge }) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge });
}

export const deny = (status = 401) => Response.json({ error: status === 401 ? 'login' : 'forbidden' }, { status });
export const bad = (error) => Response.json({ error }, { status: 400 });
export const body = (req) => req.json().catch(() => ({}));
