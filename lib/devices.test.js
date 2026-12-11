import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { createDevice, deviceForKey, listDevices, validReading, saveReadings, realHistory, nextCommand, ackCommands, COMMAND_TTL, ONLINE_MS } from './devices.js';
import { waterNow, history } from './wateringStore.js';
import { DEFAULT_FARM } from './watering.js';

const now = Date.parse('2026-12-11T08:00:00Z');
const r = (minAgo, soil = 40) => ({ at: now - minAgo * 60_000, soil, temp: 30.04, humidity: 70 });

test('device keys: only the right key works', () => {
  const db = openDb(':memory:');
  const { key } = createDevice(db, { name: 'Board A', plot: 'A' });
  assert.equal(deviceForKey(db, key).plot, 'A');
  assert.equal(deviceForKey(db, key + 'x'), null);
  assert.equal(deviceForKey(db, ''), null);
  assert.ok(!db.prepare('SELECT key_hash FROM devices').get().key_hash.includes(key)); // not stored in clear
});

test('reading validation', () => {
  assert.ok(validReading(r(1), now));
  assert.ok(validReading(r(6 * 24 * 60), now)); // 6 days old backfill is fine
  assert.ok(!validReading(r(8 * 24 * 60), now)); // too old
  assert.ok(!validReading({ ...r(1), soil: 140 }, now));
  assert.ok(!validReading({ ...r(1), at: 'x' }, now));
  assert.ok(!validReading({ at: now, soil: 1, temp: 1 }, now)); // humidity missing
});

test('offline backfill: resending a batch adds nothing, chart uses real data', () => {
  const db = openDb(':memory:');
  const { key } = createDevice(db, { name: 'Board A', plot: 'A' });
  const dev = deviceForKey(db, key);
  assert.equal(realHistory(db, 'A', now), null);
  const batch = Array.from({ length: 120 }, (_, i) => r(120 - i, 40 + (i % 3))); // 2 h buffered while offline
  assert.equal(saveReadings(db, dev, batch, now), 120);
  assert.equal(saveReadings(db, dev, batch, now), 0); // reply was lost, board resends
  const h = realHistory(db, 'A', now);
  assert.equal(h.at(-1).time, now - 60_000); // latest is the newest reading
  assert.ok(h.length >= 4 && h.length <= 6); // ~30 min steps over 2 h
  assert.equal(h[0].temp, 30);
  assert.equal(realHistory(db, 'B', now), null);
  assert.equal(listDevices(db, now)[0].online, true);
  assert.equal(listDevices(db, now + ONLINE_MS + 1)[0].online, false);
});

test('pump commands: queued for boards only, resent until done, dropped when stale', () => {
  const db = openDb(':memory:');
  waterNow(db, 'B', 5, { name: 'Ken' }, DEFAULT_FARM); // plot B has no board
  assert.equal(db.prepare('SELECT COUNT(*) n FROM commands').get().n, 0);
  const dev = deviceForKey(db, createDevice(db, { name: 'Board A', plot: 'A' }).key);
  const other = deviceForKey(db, createDevice(db, { name: 'Board C', plot: 'C' }).key);
  waterNow(db, 'A', 10, { name: 'Ken' }, DEFAULT_FARM);
  const c = nextCommand(db, dev);
  assert.equal(c.minutes, 10);
  assert.equal(nextCommand(db, other), null); // other plot's board gets nothing
  assert.equal(history(db, ['A'])[0].pump, 'sent');
  assert.equal(nextCommand(db, dev).id, c.id); // reply lost: same id again, board ignores repeats
  ackCommands(db, other, [c.id]); // wrong board can't finish it
  assert.equal(nextCommand(db, dev).id, c.id);
  ackCommands(db, dev, [c.id]);
  assert.equal(nextCommand(db, dev), null);
  assert.equal(history(db, ['A'])[0].pump, 'done');
  waterNow(db, 'A', 3, { name: 'Ken' }, DEFAULT_FARM);
  assert.equal(nextCommand(db, dev, Date.now() + COMMAND_TTL + 1), null); // too late, never waters hours later
});
