// Planting calendar: what grows in each plot, when it went in, when it should be ready.
import { localParts } from './watering.js';

// Typical days from planting seedlings to first harvest; the form fills these in, users can change them.
export const CROP_DAYS = { lettuce: 45, chilli: 90, tomato: 75, cucumber: 50, morningGlory: 30, kale: 50, basil: 45, corn: 75 };

const DAY = 864e5;
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export const validPlanting = (p, plotIds, today) =>
  plotIds.includes(p?.plot) && typeof p.crop === 'string' && !!p.crop.trim() && p.crop.length <= 40 &&
  isDate(p.planted) && p.planted <= today && Number.isInteger(p.days) && p.days >= 1 && p.days <= 400;

const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);

// Progress on `today` (local YYYY-MM-DD): day N of `days`, days left, expected harvest date.
export function progress(p, today) {
  const day = Math.round((Date.parse(today) - Date.parse(p.planted)) / DAY) + 1;
  return { day, left: p.days - day + 1, harvest: addDays(p.planted, p.days), pct: Math.min(100, Math.round((day / p.days) * 100)) };
}

export const today = (now, tz) => localParts(now, tz).date;

export const listPlantings = (db, plots, day) =>
  db.prepare(`SELECT * FROM plantings WHERE harvested IS NULL AND plot IN (${plots.map(() => '?').join(',') || "''"}) ORDER BY plot, planted`)
    .all(...plots).map((p) => ({ ...p, ...progress(p, day) }));
export const addPlanting = (db, p) => db.prepare('INSERT INTO plantings (plot, crop, planted, days) VALUES (?, ?, ?, ?)').run(p.plot, p.crop.trim(), p.planted, p.days);
export const harvestPlanting = (db, id, day) => db.prepare('UPDATE plantings SET harvested = ? WHERE id = ?').run(day, id);
export const deletePlanting = (db, id) => db.prepare('DELETE FROM plantings WHERE id = ?').run(id);
