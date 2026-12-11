import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soilStatus, tempStatus, humidityStatus } from './status.js';
import { PLOTS, reading, history } from './sim.js';

test('status thresholds', () => {
  assert.equal(soilStatus(29).level, 'bad');
  assert.equal(soilStatus(30).level, 'ok');
  assert.equal(soilStatus(81).level, 'warn');
  assert.equal(tempStatus(36).level, 'bad');
  assert.equal(humidityStatus(95).level, 'warn');
});

test('simulated data is deterministic and in range', () => {
  const t = Date.UTC(2026, 0, 1);
  assert.deepEqual(reading(PLOTS[0], t), reading(PLOTS[0], t));
  const h = history(PLOTS[1], t);
  assert.equal(h.length, 49);
  for (let i = 1; i < h.length; i++) assert.ok(Math.abs(h[i].soil - h[i - 1].soil) < 10, 'no jumps');
  for (const r of h) assert.ok(r.soil >= 0 && r.soil <= 100 && r.humidity <= 100);
});
