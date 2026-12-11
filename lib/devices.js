import { randomBytes, createHash } from 'node:crypto';

// ESP32 boards talk to the server over HTTPS with a per-device key (see firmware/README.md).
export const ONLINE_MS = 3 * 60_000; // a board posts every minute; 3 missed posts = offline
export const COMMAND_TTL = 30 * 60_000; // a pump command not picked up in 30 min is dropped, so it never waters hours late
export const MAX_BATCH = 200;
const STEP = 30 * 60_000; // chart point every 30 min, same as the simulator

const hash = (key) => createHash('sha256').update(String(key)).digest('hex'); // keys are random 192-bit, so plain sha256 is enough

export function createDevice(db, { name, plot }) {
  const key = `dev_${randomBytes(24).toString('base64url')}`;
  const { lastInsertRowid } = db.prepare('INSERT INTO devices (name, plot, key_hash, created) VALUES (?, ?, ?, ?)').run(name, plot, hash(key), Date.now());
  return { id: Number(lastInsertRowid), key }; // the key is shown once and never stored in clear
}
export const deviceForKey = (db, key) => (key ? db.prepare('SELECT * FROM devices WHERE key_hash = ?').get(hash(key)) ?? null : null);
export const listDevices = (db, now = Date.now()) =>
  db.prepare('SELECT id, name, plot, created, last_seen lastSeen FROM devices ORDER BY plot, id').all().map((d) => ({ ...d, online: !!d.lastSeen && now - d.lastSeen < ONLINE_MS }));
export const deleteDevice = (db, id) => db.prepare('DELETE FROM devices WHERE id = ?').run(id);
export const validDevice = (d, plotIds) => typeof d?.name === 'string' && !!d.name.trim() && d.name.length <= 40 && plotIds.includes(d.plot);

// A reading the board measured at `at` (ms). Buffered readings may be up to 7 days old.
export const validReading = (r, now) =>
  Number.isInteger(r?.at) && r.at > now - 7 * 864e5 && r.at < now + 5 * 60_000 &&
  [[r.soil, 0, 100], [r.temp, -20, 70], [r.humidity, 0, 100]].every(([v, lo, hi]) => typeof v === 'number' && v >= lo && v <= hi);

// Saves a batch; resending the same readings after a dropped reply adds nothing. Returns how many were new.
export function saveReadings(db, device, list, now = Date.now()) {
  const ins = db.prepare('INSERT OR IGNORE INTO readings (device_id, plot, at, soil, temp, humidity) VALUES (?, ?, ?, ?, ?, ?)');
  let n = 0;
  for (const r of list) n += Number(ins.run(device.id, device.plot, r.at, r.soil, r.temp, r.humidity).changes);
  db.prepare('UPDATE devices SET last_seen = ? WHERE id = ?').run(now, device.id);
  return n;
}

// Last 24 h of real readings for a plot in the dashboard's shape, or null when the plot has none.
export function realHistory(db, plot, now = Date.now()) {
  const rows = db.prepare('SELECT at time, soil, temp, humidity FROM readings WHERE plot = ? AND at >= ? ORDER BY at').all(plot, now - 24 * 3600_000);
  if (!rows.length) return null;
  const byStep = new Map(rows.map((r) => [Math.floor(r.time / STEP), r])); // last reading of each 30 min
  const out = [...byStep.values()];
  if (out.at(-1) !== rows.at(-1)) out.push(rows.at(-1));
  return out.map((r) => ({ time: r.time, soil: Math.round(r.soil), temp: Math.round(r.temp * 10) / 10, humidity: Math.round(r.humidity) }));
}

// Only plots with a board get a pump command; other plots just keep the watering record.
export function queuePump(db, plot, minutes, wateringId, now = Date.now()) {
  if (db.prepare('SELECT 1 FROM devices WHERE plot = ?').get(plot))
    db.prepare('INSERT INTO commands (plot, minutes, watering_id, created) VALUES (?, ?, ?, ?)').run(plot, minutes, wateringId, now);
}

// Oldest live command for this board's plot. Stays 'sent' until the board reports it done; resent if the reply was lost.
export function nextCommand(db, device, now = Date.now()) {
  const c = db.prepare("SELECT id, minutes FROM commands WHERE plot = ? AND status != 'done' AND created > ? ORDER BY id LIMIT 1").get(device.plot, now - COMMAND_TTL);
  if (c) db.prepare("UPDATE commands SET status = 'sent' WHERE id = ?").run(c.id);
  return c ?? null;
}
export function ackCommands(db, device, ids) {
  const up = db.prepare("UPDATE commands SET status = 'done' WHERE id = ? AND plot = ?");
  for (const id of ids) if (Number.isInteger(id)) up.run(id, device.plot);
}
