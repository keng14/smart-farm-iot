import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { PLOTS, history } from '../lib/sim.js';
import { DEFAULT_THRESHOLDS, validThresholds } from '../lib/status.js';
import { DEFAULT_FARM, validFarm, validSchedule, localParts, dueToday, rainCheck, litres, cost } from '../lib/watering.js';
import { CROP_DAYS, progress, validPlanting } from '../lib/calendar.js';
import { stats, reportText } from '../lib/report.js';
import { STR } from '../lib/i18n.js';
import App from '../app/page.js';

// Preview only: no server here, so the API is answered in the browser with demo accounts (password demo1234).
const users = [
  { id: 1, username: 'ken', name: 'Ken', role: 'owner', plots: [] },
  { id: 2, username: 'mali', name: 'Mali', role: 'manager', plots: [] },
  { id: 3, username: 'somchai', name: 'Somchai', role: 'worker', plots: ['C'] },
];
// Same rules as lib/auth.js checkNewUser (that file needs node:crypto, so it can't run here).
const checkNewUser = (u) => !/^[a-z0-9._-]{3,32}$/i.test(u.username ?? '') ? 'badUsername' : !String(u.name ?? '').trim() ? 'badName' : String(u.password ?? '').length < 8 ? 'badPassword' : !['manager', 'worker'].includes(u.role) ? 'badRole' : null;
let me = users[0], th = DEFAULT_THRESHOLDS, nextId = 4;
const json = (data, status = 200) => Promise.resolve(new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } }));

// Watering, in memory. Demo forecast: rain likely 3 to 7 hours from now.
let farm = { ...DEFAULT_FARM }, schedules = [{ id: 1, plot: 'A', time: '06:00', days: [0, 1, 2, 3, 4, 5, 6], minutes: 15 }], waterings = [], wid = 1, sid = 2;
const hourlyNow = () => {
  const start = Date.now() - 24 * 3600e3, time = [], p = [], mm = [];
  for (let i = 0; i < 96; i++) { const { date, time: hm } = localParts(start + i * 3600e3, farm.tz); time.push(`${date}T${hm.slice(0, 2)}:00`); const wet = i >= 27 && i < 31; p.push(wet ? 80 : 5 + (i * 7) % 20); mm.push(wet ? 3 : 0); }
  return { time, precipitation_probability: p, precipitation: mm };
};
const seen = () => (me.role === 'worker' ? me.plots : PLOTS.map((p) => p.id));
function watering(path, method, body) {
  const now = Date.now(), plots = seen(), hourly = hourlyNow(), editor = me.role !== 'worker';
  if (path === '/api/watering/now') {
    if (!plots.includes(body.plot)) return json({ error: 'forbidden' }, 403);
    if (!Number.isInteger(body.minutes) || body.minutes < 1 || body.minutes > 120) return json({ error: 'badMinutes' }, 400);
    waterings.unshift({ id: wid++, plot: body.plot, at: now, minutes: body.minutes, litres: litres(body.minutes, farm), source: 'manual', status: 'done', byUser: me.name });
    return json({ ok: true });
  }
  if (path === '/api/watering/farm') {
    if (me.role !== 'owner') return json({ error: 'forbidden' }, 403);
    if (!validFarm(body)) return json({ error: 'badFarm' }, 400);
    farm = { ...body }; return json({ ok: true });
  }
  if (path.startsWith('/api/watering/schedules')) {
    if (!editor) return json({ error: 'forbidden' }, 403);
    if (method === 'DELETE') { const id = Number(path.split('/').pop()); schedules = schedules.filter((s) => s.id !== id); return json({ ok: true }); }
    if (!validSchedule(body, PLOTS.map((p) => p.id))) return json({ error: 'badSchedule' }, 400);
    schedules.push({ ...body, id: sid++, days: [...body.days].sort() }); schedules.sort((a, b) => a.time.localeCompare(b.time)); return json({ ok: true });
  }
  for (const s of schedules) {
    const date = dueToday(s, now, farm.tz);
    if (!date || waterings.some((w) => w.sid === s.id && w.date === date)) continue;
    const r = rainCheck(hourly, date, s.time, farm), skip = !!r?.rain;
    waterings.unshift({ id: wid++, sid: s.id, date, plot: s.plot, at: now, minutes: s.minutes, litres: skip ? 0 : litres(s.minutes, farm), source: 'schedule', status: skip ? 'skipped' : 'done', prob: r?.prob ?? null });
  }
  const { date, time } = localParts(now, farm.tz);
  const i = Math.max(0, hourly.time.findIndex((t) => t >= `${date}T${time.slice(0, 2)}:00`));
  const forecast = hourly.time.slice(i, i + 24).map((t, k) => ({ t, prob: hourly.precipitation_probability[i + k], mm: hourly.precipitation[i + k] }));
  const totals = (days) => plots.map((plot) => { const rows = waterings.filter((w) => w.plot === plot && w.status === 'done' && w.at >= now - days * 864e5); const l = rows.reduce((n, w) => n + w.litres, 0); return { plot, litres: l, runs: rows.length, cost: cost(l, farm) }; }).filter((u) => u.runs);
  return json({ farm: editor ? farm : { tz: farm.tz, rainProb: farm.rainProb, rainMm: farm.rainMm, rainHours: farm.rainHours }, forecast, schedules: schedules.filter((s) => plots.includes(s.plot)), history: waterings.filter((w) => plots.includes(w.plot)).slice(0, 40), week: totals(7), month: totals(30) });
}

// Devices, planting calendar, weekly report (preview only: one demo board on plot A that "posts" every minute).
const isoDay = (ms) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);
let boards = [{ id: 1, name: 'บอร์ดแปลง A', plot: 'A', created: Date.now() - 20 * 864e5, lastSeen: Date.now() - 30e3, online: true }], bid = 2;
setInterval(() => { boards[0] && boards[0].plot === 'A' && (boards[0].lastSeen = Date.now()); }, 60e3);
let plantings = [
  { id: 1, plot: 'A', crop: 'lettuce', planted: isoDay(Date.now() - 32 * 864e5), days: 45 },
  { id: 2, plot: 'B', crop: 'chilli', planted: isoDay(Date.now() - 20 * 864e5), days: 90 },
  { id: 3, plot: 'C', crop: 'tomato', planted: isoDay(Date.now() - 74 * 864e5), days: 75 },
], pid = 4;
const listP = () => plantings.filter((p) => seen().includes(p.plot)).map((p) => ({ ...p, ...progress(p, isoDay(Date.now())) }));
function extra(path, method, body) {
  if (path.startsWith('/api/devices')) {
    if (me.role !== 'owner') return json({ error: 'forbidden' }, 403);
    if (method === 'POST') {
      if (!String(body.name ?? '').trim() || !PLOTS.some((p) => p.id === body.plot)) return json({ error: 'badDevice' }, 400);
      boards.push({ id: bid++, name: body.name.trim(), plot: body.plot, created: Date.now(), lastSeen: null, online: false });
      return json({ key: 'dev_ตัวอย่าง_' + Math.random().toString(36).slice(2, 14), devices: boards });
    }
    if (method === 'DELETE') boards = boards.filter((b) => b.id !== Number(path.split('/').pop()));
    return json(boards);
  }
  if (path.startsWith('/api/plantings')) {
    if (method !== 'GET') {
      if (me.role === 'worker') return json({ error: 'forbidden' }, 403);
      const id = Number(path.split('/').pop());
      if (method === 'POST') { if (!validPlanting(body, PLOTS.map((p) => p.id), isoDay(Date.now()))) return json({ error: 'badPlanting' }, 400); plantings.push({ ...body, id: pid++ }); }
      else plantings = plantings.filter((p) => p.id !== id); // harvested or removed: off the calendar either way
    }
    return json(listP());
  }
  if (path.startsWith('/api/report')) {
    if (me.role === 'worker') return json({ error: 'forbidden' }, 403);
    if (method === 'POST') return json({ line: true, email: null });
    const lang = path.includes('lang=en') ? 'en' : 'th', now = Date.now();
    watering('/api/watering', 'GET', {}); // make sure due schedules are recorded
    const rep = { from: isoDay(now - 7 * 864e5), to: isoDay(now), plots: PLOTS.map((p) => {
      const h = history(p, now, 168, 60), l = waterings.filter((w) => w.plot === p.id && w.status === 'done' && w.at > now - 7 * 864e5).reduce((a, w) => a + w.litres, 0);
      return { id: p.id, real: boards.some((b) => b.plot === p.id && b.lastSeen), soil: stats(h.map((r) => r.soil)), temp: stats(h.map((r) => r.temp)), humidity: stats(h.map((r) => r.humidity)), litres: l, cost: cost(l, farm),
        crops: listP().filter((c) => c.plot === p.id).map((c) => ({ crop: c.crop, left: c.left, harvest: c.harvest })) };
    }) };
    return json({ text: reportText(rep, lang), channels: { line: true, email: false } });
  }
  return null;
}
const realFetch = window.fetch.bind(window);
window.fetch = (url, opts = {}) => {
  const path = String(url), method = opts.method || 'GET', body = opts.body ? JSON.parse(opts.body) : {};
  if (!path.startsWith('/api/')) return realFetch(url, opts);
  if (path === '/api/me') return json({ user: me, needsSetup: false });
  if (path === '/api/auth/login') {
    const u = users.find((x) => x.username === String(body.username).toLowerCase());
    if (!u || body.password !== 'demo1234') return json({ error: 'badLogin' }, 401);
    return json({ user: (me = u) });
  }
  if (path === '/api/auth/logout') { me = null; return json({ ok: true }); }
  if (!me) return json({ error: 'login' }, 401);
  if (path === '/api/readings') {
    const now = Date.now(), ok = me.role === 'worker' ? me.plots : PLOTS.map((p) => p.id);
    return json(PLOTS.filter((p) => ok.includes(p.id)).map((p) => { const h = history(p, now); const board = boards.filter((b) => b.plot === p.id); return { id: p.id, name: p.name, area: p.area, latest: h.at(-1), history: h, source: board.some((b) => b.lastSeen) ? 'device' : 'sim', online: board.length ? board.some((b) => b.online) : null }; }));
  }
  if (path === '/api/thresholds') {
    if (method === 'GET') return json(th);
    if (me.role === 'worker') return json({ error: 'forbidden' }, 403);
    if (!validThresholds(body)) return json({ error: 'badThresholds' }, 400);
    return json((th = body));
  }
  if (path.startsWith('/api/users')) {
    if (me.role !== 'owner') return json({ error: 'forbidden' }, 403);
    if (method === 'POST') {
      const err = checkNewUser(body) || (users.some((u) => u.username === body.username.toLowerCase()) && 'usernameTaken');
      if (err) return json({ error: err }, 400);
      users.push({ id: nextId++, username: body.username.toLowerCase(), name: body.name, role: body.role, plots: body.role === 'worker' ? body.plots : [] });
    }
    if (method === 'DELETE') {
      const id = Number(path.split('/').pop());
      if (id === me.id) return json({ error: 'cannotRemove' }, 400);
      users.splice(users.findIndex((u) => u.id === id), 1);
    }
    return json(users);
  }
  if (path.startsWith('/api/watering')) return watering(path, method, body);
  const x = extra(path, method, body); if (x) return x;
  return json({ error: 'notFound' }, 404);
};
createRoot(document.getElementById('root')).render(createElement(App));
