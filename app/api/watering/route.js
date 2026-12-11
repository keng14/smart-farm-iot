import { db } from '../../../lib/db.js';
import { can, visiblePlots } from '../../../lib/auth.js';
import { getForecast } from '../../../lib/weather.js';
import { cost, localParts } from '../../../lib/watering.js';
import { readFarm, listSchedules, runDue, history, usage } from '../../../lib/wateringStore.js';
import { maybeSendWeekly } from '../../../lib/report.js';
import { currentUser, deny } from '../../../lib/session.js';

export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await currentUser();
  if (!me) return deny();
  const plots = visiblePlots(me), farm = readFarm(db()), now = Date.now();
  const hourly = await getForecast(farm);
  runDue(db(), now, hourly, farm);
  await maybeSendWeekly(db(), now);
  // Next 24 forecast hours from the current local hour.
  const { date, time } = localParts(now, farm.tz);
  const i = hourly ? Math.max(0, hourly.time.findIndex((t) => t >= `${date}T${time.slice(0, 2)}:00`)) : 0;
  const forecast = hourly && hourly.time.slice(i, i + 24).map((t, k) => ({ t, prob: hourly.precipitation_probability[i + k], mm: hourly.precipitation[i + k] }));
  const totals = (days) => usage(db(), plots, days, now).map((u) => ({ ...u, cost: cost(u.litres, farm) }));
  return Response.json({
    farm: can(me, 'settings') ? farm : { tz: farm.tz, rainProb: farm.rainProb, rainMm: farm.rainMm, rainHours: farm.rainHours },
    forecast,
    schedules: listSchedules(db()).filter((s) => plots.includes(s.plot)),
    history: history(db(), plots),
    week: totals(7),
    month: totals(30),
  });
}
