import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { validPlanting, progress, addPlanting, listPlantings, harvestPlanting } from './calendar.js';
import { stats, weeklyReport, reportText, sendReport, maybeSendWeekly, channels } from './report.js';
import { createDevice, deviceForKey, saveReadings } from './devices.js';
import { waterNow } from './wateringStore.js';
import { DEFAULT_FARM } from './watering.js';

const ids = ['A', 'B', 'C'];

test('planting validation and progress', () => {
  const p = { plot: 'A', crop: 'Lettuce', planted: '2026-12-01', days: 45 };
  assert.ok(validPlanting(p, ids, '2026-12-11'));
  assert.ok(!validPlanting({ ...p, planted: '2026-12-12' }, ids, '2026-12-11')); // future
  assert.ok(!validPlanting({ ...p, planted: '2026-13-01' }, ids, '2026-12-11'));
  assert.ok(!validPlanting({ ...p, days: 0 }, ids, '2026-12-11'));
  assert.ok(!validPlanting({ ...p, plot: 'Z' }, ids, '2026-12-11'));
  assert.deepEqual(progress(p, '2026-12-01'), { day: 1, left: 45, harvest: '2027-01-15', pct: 2 });
  assert.equal(progress(p, '2027-01-14').left, 1);
  assert.equal(progress(p, '2027-01-20').pct, 100);
});

test('harvested crops leave the calendar', () => {
  const db = openDb(':memory:');
  addPlanting(db, { plot: 'A', crop: 'Lettuce', planted: '2026-12-01', days: 45 });
  addPlanting(db, { plot: 'C', crop: 'Tomato', planted: '2026-11-01', days: 75 });
  assert.equal(listPlantings(db, ['A', 'B', 'C'], '2026-12-11').length, 2);
  assert.equal(listPlantings(db, ['C'], '2026-12-11').length, 1); // worker on C
  harvestPlanting(db, 1, '2026-12-11');
  assert.deepEqual(listPlantings(db, ids, '2026-12-11').map((p) => p.crop), ['Tomato']);
});

test('stats', () => {
  assert.deepEqual(stats([20, 30, 40.04]), { avg: 30, max: 40, min: 20 });
  assert.equal(stats([]), null);
});

test('weekly report uses real readings where a board sent them', () => {
  const db = openDb(':memory:');
  const now = Date.now();
  const dev = deviceForKey(db, createDevice(db, { name: 'A', plot: 'A' }).key);
  saveReadings(db, dev, [10, 50, 30].map((soil, i) => ({ at: now - (i + 1) * 3600e3, soil, temp: 30, humidity: 70 })), now);
  saveReadings(db, dev, [{ at: now - 8 * 864e5 + 1, soil: 99, temp: 30, humidity: 70 }], now - 864e5); // older than a week
  waterNow(db, 'A', 10, { name: 'Ken' }, DEFAULT_FARM);
  addPlanting(db, { plot: 'A', crop: 'lettuce', planted: '2026-12-01', days: 45 });
  const rep = weeklyReport(db, now);
  const a = rep.plots[0];
  assert.deepEqual(a.soil, { avg: 30, max: 50, min: 10 });
  assert.equal(a.real, true);
  assert.equal(a.litres, 100);
  assert.equal(rep.plots[1].real, false);
  assert.ok(rep.plots[1].soil.max >= rep.plots[1].soil.min);
  const th = reportText(rep, 'th'), en = reportText(rep, 'en');
  assert.match(th, /เฉลี่ย 30% · สูงสุด 50% · ต่ำสุด 10%/);
  assert.match(en, /Lettuce: \d+ days to harvest/);
  assert.match(th, /ผักสลัด: อีก \d+ วันเก็บเกี่ยว/);
  assert.match(en, /Whole farm: 100 L/);
});

test('sending: only set-up channels, weekly once on Monday morning', async () => {
  const calls = [];
  const fake = async (url, o) => { calls.push({ url, body: JSON.parse(o.body), auth: o.headers.authorization }); return { ok: true }; };
  const env = { LINE_CHANNEL_TOKEN: 'tok', LINE_TO: 'U123' };
  assert.deepEqual(channels(env), { line: true, email: false });
  assert.deepEqual(await sendReport('hi', 's', env, fake), { line: true, email: null });
  assert.equal(calls[0].url, 'https://api.line.me/v2/bot/message/push');
  assert.deepEqual(calls[0].body, { to: 'U123', messages: [{ type: 'text', text: 'hi' }] });
  assert.equal(calls[0].auth, 'Bearer tok');

  const db = openDb(':memory:');
  const mon0630 = Date.parse('2026-12-13T23:30:00Z'), mon0730 = Date.parse('2026-12-14T00:30:00Z'); // Bangkok Mon 06:30 / 07:30
  calls.length = 0;
  assert.equal(await maybeSendWeekly(db, mon0630, env, fake), null); // too early
  assert.deepEqual(await maybeSendWeekly(db, mon0730, env, fake), { line: true, email: null });
  assert.equal(await maybeSendWeekly(db, mon0730 + 3600e3, env, fake), null); // already sent today
  assert.equal(await maybeSendWeekly(db, mon0730 + 864e5, env, fake), null); // Tuesday
  assert.deepEqual(await maybeSendWeekly(db, mon0730 + 7 * 864e5, env, fake), { line: true, email: null }); // next Monday
  assert.equal(calls.length, 2);
  assert.equal(await maybeSendWeekly(openDb(':memory:'), mon0730, {}, fake), null); // nothing set up
});
