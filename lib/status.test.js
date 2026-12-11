import { test } from 'node:test';
import assert from 'node:assert/strict';
import { status, alertsFor, worstLevel, DEFAULT_THRESHOLDS } from './status.js';
import { PLOTS, reading, history } from './sim.js';

test('status thresholds', () => {
  assert.equal(status('soil', 29).level, 'bad');
  assert.equal(status('soil', 30).level, 'ok');
  assert.equal(status('soil', 81).level, 'warn');
  assert.equal(status('temp', 36).level, 'bad');
  assert.equal(status('humidity', 95).level, 'warn');
});

test('custom thresholds and alerts', () => {
  const th = { ...DEFAULT_THRESHOLDS, soil: { low: 50, high: 90 } };
  assert.equal(status('soil', 45, th).level, 'bad');
  const a = alertsFor({ soil: 20, temp: 30, humidity: 95 });
  assert.deepEqual(a.map((x) => x.metric), ['soil', 'humidity']); // bad before warn
  assert.equal(worstLevel(a), 'bad');
  assert.equal(worstLevel(alertsFor({ soil: 50, temp: 25, humidity: 60 })), 'ok');
});

test('simulated data is deterministic and in range', () => {
  const t = Date.UTC(2026, 0, 1);
  assert.deepEqual(reading(PLOTS[0], t), reading(PLOTS[0], t));
  const h = history(PLOTS[1], t);
  assert.equal(h.length, 49);
  for (let i = 1; i < h.length; i++) assert.ok(Math.abs(h[i].soil - h[i - 1].soil) < 10, 'no jumps');
  for (const r of h) assert.ok(r.soil >= 0 && r.soil <= 100 && r.humidity <= 100);
});
