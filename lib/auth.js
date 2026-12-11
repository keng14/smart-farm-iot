import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { PLOTS } from './sim.js';

export const ROLES = ['owner', 'manager', 'worker'];
// What each role may do. Workers see only the plots assigned to them.
export const CAN = {
  owner: { users: true, settings: true, allPlots: true },
  manager: { users: false, settings: true, allPlots: true },
  worker: { users: false, settings: false, allPlots: false },
};
export const can = (user, what) => !!user && !!CAN[user.role]?.[what];

const SESSION_DAYS = 30;
const PLOT_IDS = PLOTS.map((p) => p.id);

export function hashPassword(pw) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pw, salt, 32).toString('hex')}`;
}
export function verifyPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const a = scryptSync(pw, Buffer.from(salt, 'hex'), 32), b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

// Validate input from forms; returns an error code or null.
export function checkNewUser({ username, name, password, role, plots }) {
  if (typeof username !== 'string' || !/^[a-z0-9._-]{3,32}$/i.test(username)) return 'badUsername';
  if (typeof name !== 'string' || !name.trim() || name.length > 60) return 'badName';
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) return 'badPassword';
  if (!ROLES.includes(role)) return 'badRole';
  if (!Array.isArray(plots) || plots.some((p) => !PLOT_IDS.includes(p))) return 'badPlots';
  return null;
}

const toUser = (r) => r ? { id: r.id, username: r.username, name: r.name, role: r.role, plots: JSON.parse(r.plots) } : null;

export const userCount = (db) => db.prepare('SELECT COUNT(*) n FROM users').get().n;
export const listUsers = (db) => db.prepare('SELECT * FROM users ORDER BY created').all().map(toUser);

export function createUser(db, u) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (username, name, role, plots, pw, created) VALUES (?, ?, ?, ?, ?, ?)')
    .run(u.username.trim(), u.name.trim(), u.role, JSON.stringify(u.role === 'worker' ? u.plots : []), hashPassword(u.password), Date.now());
  return Number(lastInsertRowid);
}

export function login(db, username, password) {
  const r = db.prepare('SELECT * FROM users WHERE username = ?').get(String(username ?? ''));
  // Hash even when the user is missing so timing doesn't reveal which usernames exist.
  const ok = verifyPassword(String(password ?? ''), r?.pw ?? hashPassword('x'));
  if (!r || !ok) return null;
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)').run(token, r.id, Date.now() + SESSION_DAYS * 864e5);
  return { token, user: toUser(r), maxAge: SESSION_DAYS * 86400 };
}

export function userForToken(db, token) {
  if (!token) return null;
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  return toUser(db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(token));
}

export const logout = (db, token) => db.prepare('DELETE FROM sessions WHERE token = ?').run(String(token ?? ''));

export const visiblePlots = (user) => (can(user, 'allPlots') ? PLOT_IDS : user?.plots ?? []);
