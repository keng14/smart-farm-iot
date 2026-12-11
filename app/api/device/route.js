import { db } from '../../../lib/db.js';
import { deviceForKey, validReading, saveReadings, nextCommand, ackCommands, MAX_BATCH } from '../../../lib/devices.js';
import { getForecast } from '../../../lib/weather.js';
import { readFarm, runDue } from '../../../lib/wateringStore.js';
import { maybeSendWeekly } from '../../../lib/report.js';
import { bad, body } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

// The ESP32 posts here once a minute: buffered readings + finished pump commands.
// Reply: { saved, pump: { id, minutes } | null, time } — `time` lets a board without NTP set its clock.
export async function POST(req) {
  const device = deviceForKey(db(), req.headers.get('authorization')?.replace(/^Bearer\s+/i, ''));
  if (!device) return Response.json({ error: 'badKey' }, { status: 401 });
  const now = Date.now(), b = await body(req);
  const readings = Array.isArray(b.readings) ? b.readings : [];
  if (readings.length > MAX_BATCH) return bad('tooMany');
  if (!readings.every((r) => validReading(r, now))) return bad('badReading');
  ackCommands(db(), device, Array.isArray(b.done) ? b.done : []);
  const saved = saveReadings(db(), device, readings, now);
  const farm = readFarm(db());
  runDue(db(), now, await getForecast(farm), farm); // the board's minute tick is the watering timer
  await maybeSendWeekly(db(), now);
  return Response.json({ saved, pump: nextCommand(db(), device, now), time: now });
}
