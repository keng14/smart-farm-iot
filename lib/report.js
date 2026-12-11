// Weekly report: average / highest / lowest per plot, water used, crops. Sent by LINE and/or email.
import { PLOTS, history as simHistory } from './sim.js';
import { localParts, cost } from './watering.js';
import { usage, readFarm } from './wateringStore.js';
import { listPlantings, today } from './calendar.js';
import { STR, plotName } from './i18n.js';

const WEEK = 7 * 864e5;
const METRICS = ['soil', 'temp', 'humidity'];
const r1 = (v) => Math.round(v * 10) / 10;

export const stats = (values) =>
  values.length ? { avg: r1(values.reduce((a, b) => a + b, 0) / values.length), max: r1(Math.max(...values)), min: r1(Math.min(...values)) } : null;

export function weeklyReport(db, now = Date.now()) {
  const farm = readFarm(db), plots = PLOTS.map((p) => p.id), day = today(now, farm.tz);
  const water = usage(db, plots, 7, now);
  const crops = listPlantings(db, plots, day);
  return {
    from: localParts(now - WEEK, farm.tz).date,
    to: day,
    plots: PLOTS.map((p) => {
      const rows = db.prepare('SELECT soil, temp, humidity FROM readings WHERE plot = ? AND at >= ?').all(p.id, now - WEEK);
      const data = rows.length ? rows : simHistory(p, now, 168, 60);
      const l = water.find((u) => u.plot === p.id)?.litres ?? 0;
      return {
        id: p.id, real: rows.length > 0,
        ...Object.fromEntries(METRICS.map((m) => [m, stats(data.map((r) => r[m]))])),
        litres: l, cost: cost(l, farm),
        crops: crops.filter((c) => c.plot === p.id).map((c) => ({ crop: c.crop, left: c.left, harvest: c.harvest })),
      };
    }),
  };
}

// Plain text, so it reads the same in LINE and in email.
export function reportText(rep, lang = 'th') {
  const t = STR[lang], unit = { soil: '%', temp: '°C', humidity: '%' };
  const lines = [t.rTitle(rep.from, rep.to), ''];
  for (const p of rep.plots) {
    lines.push(`${plotName(p.id, lang)}${p.real ? '' : ` (${t.srcSim})`}`);
    for (const m of METRICS) if (p[m]) lines.push(`  ${t.metric[m]}: ${t.rAvg} ${p[m].avg}${unit[m]} · ${t.rMax} ${p[m].max}${unit[m]} · ${t.rMin} ${p[m].min}${unit[m]}`);
    lines.push(`  ${t.rWater(p.litres, p.cost)}`);
    for (const c of p.crops) { const name = t.cropNames[c.crop] ?? c.crop; lines.push(`  ${c.left > 0 ? t.rCrop(name, c.left, c.harvest) : t.rReady(name)}`); }
    lines.push('');
  }
  const l = rep.plots.reduce((a, p) => a + p.litres, 0), c = rep.plots.reduce((a, p) => a + p.cost, 0);
  lines.push(t.rTotal(l, Math.round(c * 100) / 100));
  return lines.join('\n');
}

// Which channels are switched on (by server environment variables, see README).
export const channels = (env = process.env) => ({ line: !!(env.LINE_CHANNEL_TOKEN && env.LINE_TO), email: !!(env.RESEND_API_KEY && env.REPORT_EMAIL_TO && env.REPORT_EMAIL_FROM) });

// Returns { line, email } with true / false / null (not set up) per channel.
export async function sendReport(text, subject, env = process.env, fetcher = fetch) {
  const on = channels(env), out = { line: null, email: null };
  const post = (url, token, body) =>
    fetcher(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) })
      .then((r) => r.ok).catch(() => false);
  if (on.line) // LINE Messaging API push; a text message holds at most 5000 characters
    out.line = await post('https://api.line.me/v2/bot/message/push', env.LINE_CHANNEL_TOKEN, { to: env.LINE_TO, messages: [{ type: 'text', text: text.slice(0, 5000) }] });
  if (on.email)
    out.email = await post('https://api.resend.com/emails', env.RESEND_API_KEY, { from: env.REPORT_EMAIL_FROM, to: env.REPORT_EMAIL_TO.split(',').map((s) => s.trim()), subject, text });
  return out;
}

// Sends once a week, on the first check from Monday 07:00 farm time. Called on app opens and board posts.
// shortcut: no board and nobody opening the app on Monday = report goes out late; add a server cron if that matters
export async function maybeSendWeekly(db, now = Date.now(), env = process.env, fetcher = fetch) {
  const farm = readFarm(db), { date, time, dow } = localParts(now, farm.tz);
  if (dow !== 1 || time < '07:00' || !Object.values(channels(env)).some(Boolean)) return null;
  const done = db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('report_week', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value WHERE value != excluded.value").run(date);
  if (!done.changes) return null; // already sent this Monday (a failed send is not retried; "Send now" covers it)
  const lang = env.REPORT_LANG === 'en' ? 'en' : 'th';
  const rep = weeklyReport(db, now);
  return sendReport(reportText(rep, lang), STR[lang].rSubject(rep.from, rep.to), env, fetcher);
}
