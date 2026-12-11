import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FARM, validFarm, validSchedule, localParts, dueToday, rainCheck, litres, cost } from './watering.js';

const tz = 'Asia/Bangkok';
const at = (iso) => Date.parse(iso); // UTC instants

test('local time in the farm time zone', () => {
  // 2026-12-11 23:30 UTC is 06:30 on Sat 12th in Bangkok (UTC+7)
  assert.deepEqual(localParts(at('2026-12-11T23:30:00Z'), tz), { date: '2026-12-12', time: '06:30', dow: 6 });
});

test('schedule due today', () => {
  const s = { plot: 'A', time: '06:00', minutes: 15, days: [6] };
  assert.equal(dueToday(s, at('2026-12-11T23:30:00Z'), tz), '2026-12-12'); // Sat 06:30
  assert.equal(dueToday(s, at('2026-12-11T22:30:00Z'), tz), null); // Sat 05:30, not yet
  assert.equal(dueToday({ ...s, days: [1] }, at('2026-12-11T23:30:00Z'), tz), null); // not a Monday
});

test('rain forecast skips watering', () => {
  const hourly = {
    time: ['2026-12-12T05:00', '2026-12-12T06:00', '2026-12-12T07:00', '2026-12-12T08:00'],
    precipitation_probability: [90, 10, 20, 70],
    precipitation: [3, 0, 0.5, 1.6],
  };
  const r = rainCheck(hourly, '2026-12-12', '06:00', DEFAULT_FARM); // looks at 06:00..
  assert.deepEqual(r, { rain: true, prob: 70, mm: 2.1 });
  assert.equal(rainCheck(hourly, '2026-12-12', '06:00', { ...DEFAULT_FARM, rainHours: 2 }).rain, false); // 06-07: 20%, 0.5mm
  assert.equal(rainCheck(null, '2026-12-12', '06:00', DEFAULT_FARM), null);
});

test('validation and cost', () => {
  assert.ok(validFarm(DEFAULT_FARM));
  assert.ok(!validFarm({ ...DEFAULT_FARM, tz: 'Mars/Base' }));
  assert.ok(!validFarm({ ...DEFAULT_FARM, rainProb: 120 }));
  const ok = { plot: 'A', time: '06:00', minutes: 15, days: [1, 3, 5] };
  assert.ok(validSchedule(ok, ['A', 'B']));
  assert.ok(!validSchedule({ ...ok, time: '25:00' }, ['A']));
  assert.ok(!validSchedule({ ...ok, days: [] }, ['A']));
  assert.ok(!validSchedule({ ...ok, plot: 'Z' }, ['A']));
  assert.equal(litres(15, DEFAULT_FARM), 150);
  assert.equal(cost(1500, DEFAULT_FARM), 22.5); // 1.5 m3 x 15 baht
});

test('due schedules are recorded once, skipped when rain is forecast', async () => {
  const { openDb } = await import('./db.js');
  const { addSchedule, runDue, history, usage, waterNow } = await import('./wateringStore.js');
  const db = openDb(':memory:');
  addSchedule(db, { plot: 'A', time: '06:00', minutes: 10, days: [0, 1, 2, 3, 4, 5, 6] });
  addSchedule(db, { plot: 'B', time: '06:00', minutes: 20, days: [0, 1, 2, 3, 4, 5, 6] });
  const now = at('2026-12-11T23:30:00Z'); // 06:30 local
  const wet = { time: ['2026-12-12T06:00'], precipitation_probability: [80], precipitation: [4] };
  runDue(db, now, wet, DEFAULT_FARM);
  runDue(db, now + 60_000, null, DEFAULT_FARM); // second check the same day changes nothing
  let h = history(db, ['A', 'B']);
  assert.equal(h.length, 2);
  assert.ok(h.every((x) => x.status === 'skipped' && x.litres === 0 && x.prob === 80));
  waterNow(db, 'A', 5, { name: 'Somchai' }, DEFAULT_FARM);
  assert.deepEqual(usage(db, ['A', 'B'], 7, Date.now()).map((u) => [u.plot, u.litres]), [['A', 50]]);
  assert.deepEqual(history(db, ['B']).map((x) => x.plot), ['B']); // only visible plots
});
