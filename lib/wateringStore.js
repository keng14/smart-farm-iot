import { DEFAULT_FARM, dueToday, rainCheck, litres } from './watering.js';
import { queuePump } from './devices.js';

export const readFarm = (db) => ({ ...DEFAULT_FARM, ...JSON.parse(db.prepare("SELECT value FROM settings WHERE key = 'farm'").get()?.value ?? '{}') });
export const saveFarm = (db, f) =>
  db.prepare("INSERT INTO settings (key, value) VALUES ('farm', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(f));

const toSchedule = (r) => ({ id: r.id, plot: r.plot, time: r.time, days: JSON.parse(r.days), minutes: r.minutes });
export const listSchedules = (db) => db.prepare('SELECT * FROM schedules ORDER BY time').all().map(toSchedule);

export function addSchedule(db, s) {
  db.prepare('INSERT INTO schedules (plot, time, days, minutes, created) VALUES (?, ?, ?, ?, ?)').run(s.plot, s.time, JSON.stringify([...s.days].sort()), s.minutes, Date.now());
}

// Record today's run of every due schedule once: watered, or skipped because rain is forecast.
// Called when someone opens the app and on every ESP32 post (once a minute), so a board acts as the timer.
// shortcut: with no board online and nobody opening the app, a run is recorded late; add a server cron if that matters
export function runDue(db, now, hourly, farm) {
  const insert = db.prepare(`INSERT OR IGNORE INTO waterings (plot, at, minutes, litres, source, status, schedule_id, run_date, rain_prob, rain_mm)
    VALUES (?, ?, ?, ?, 'schedule', ?, ?, ?, ?, ?)`);
  for (const s of listSchedules(db)) {
    const date = dueToday(s, now, farm.tz);
    if (!date) continue;
    const r = rainCheck(hourly, date, s.time, farm);
    const skip = !!r?.rain;
    const { changes, lastInsertRowid } = insert.run(s.plot, now, s.minutes, skip ? 0 : litres(s.minutes, farm), skip ? 'skipped' : 'done', s.id, date, r?.prob ?? null, r?.mm ?? null);
    if (changes && !skip) queuePump(db, s.plot, s.minutes, Number(lastInsertRowid), now);
  }
}

export function waterNow(db, plot, minutes, user, farm) {
  const { lastInsertRowid } = db.prepare(`INSERT INTO waterings (plot, at, minutes, litres, source, status, by_user) VALUES (?, ?, ?, ?, 'manual', 'done', ?)`)
    .run(plot, Date.now(), minutes, litres(minutes, farm), user.name);
  queuePump(db, plot, minutes, Number(lastInsertRowid));
}

export function history(db, plots, limit = 40) {
  const q = `SELECT w.id, w.plot, at, w.minutes, litres, source, w.status, rain_prob prob, rain_mm mm, by_user byUser, c.status pump
    FROM waterings w LEFT JOIN commands c ON c.watering_id = w.id
    WHERE w.plot IN (${plots.map(() => '?').join(',') || "''"}) ORDER BY at DESC, w.id DESC LIMIT ?`;
  return db.prepare(q).all(...plots, limit);
}

// Litres used per plot over the last `days` days.
export function usage(db, plots, days, now = Date.now()) {
  const q = `SELECT plot, SUM(litres) litres, COUNT(*) runs FROM waterings
    WHERE status = 'done' AND at >= ? AND plot IN (${plots.map(() => '?').join(',') || "''"}) GROUP BY plot`;
  return db.prepare(q).all(now - days * 864e5, ...plots);
}
