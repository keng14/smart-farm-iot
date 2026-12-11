import { DEFAULT_FARM, dueToday, rainCheck, litres } from './watering.js';

export const readFarm = (db) => ({ ...DEFAULT_FARM, ...JSON.parse(db.prepare("SELECT value FROM settings WHERE key = 'farm'").get()?.value ?? '{}') });
export const saveFarm = (db, f) =>
  db.prepare("INSERT INTO settings (key, value) VALUES ('farm', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(JSON.stringify(f));

const toSchedule = (r) => ({ id: r.id, plot: r.plot, time: r.time, days: JSON.parse(r.days), minutes: r.minutes });
export const listSchedules = (db) => db.prepare('SELECT * FROM schedules ORDER BY time').all().map(toSchedule);

export function addSchedule(db, s) {
  db.prepare('INSERT INTO schedules (plot, time, days, minutes, created) VALUES (?, ?, ?, ?, ?)').run(s.plot, s.time, JSON.stringify([...s.days].sort()), s.minutes, Date.now());
}

// Record today's run of every due schedule once: watered, or skipped because rain is forecast.
// shortcut: runs are recorded when someone opens the app and no pump is switched; step 5 moves this to a timer that drives the ESP32 pump
export function runDue(db, now, hourly, farm) {
  const insert = db.prepare(`INSERT OR IGNORE INTO waterings (plot, at, minutes, litres, source, status, schedule_id, run_date, rain_prob, rain_mm)
    VALUES (?, ?, ?, ?, 'schedule', ?, ?, ?, ?, ?)`);
  for (const s of listSchedules(db)) {
    const date = dueToday(s, now, farm.tz);
    if (!date) continue;
    const r = rainCheck(hourly, date, s.time, farm);
    const skip = !!r?.rain;
    insert.run(s.plot, now, s.minutes, skip ? 0 : litres(s.minutes, farm), skip ? 'skipped' : 'done', s.id, date, r?.prob ?? null, r?.mm ?? null);
  }
}

export function waterNow(db, plot, minutes, user, farm) {
  db.prepare(`INSERT INTO waterings (plot, at, minutes, litres, source, status, by_user) VALUES (?, ?, ?, ?, 'manual', 'done', ?)`)
    .run(plot, Date.now(), minutes, litres(minutes, farm), user.name);
}

export function history(db, plots, limit = 40) {
  const q = `SELECT id, plot, at, minutes, litres, source, status, rain_prob prob, rain_mm mm, by_user byUser FROM waterings
    WHERE plot IN (${plots.map(() => '?').join(',') || "''"}) ORDER BY at DESC LIMIT ?`;
  return db.prepare(q).all(...plots, limit);
}

// Litres used per plot over the last `days` days.
export function usage(db, plots, days, now = Date.now()) {
  const q = `SELECT plot, SUM(litres) litres, COUNT(*) runs FROM waterings
    WHERE status = 'done' AND at >= ? AND plot IN (${plots.map(() => '?').join(',') || "''"}) GROUP BY plot`;
  return db.prepare(q).all(now - days * 864e5, ...plots);
}
