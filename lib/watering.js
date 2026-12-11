// Watering rules: pure functions, no I/O, so they are easy to test.

export const DEFAULT_FARM = {
  lat: 13.75, lon: 100.5, tz: 'Asia/Bangkok', // farm location (default: central Thailand)
  flow: 10, // litres per minute per plot valve
  price: 15, // baht per cubic metre of water
  rainProb: 60, // skip when rain chance reaches this % ...
  rainMm: 2, // ... or this many mm are forecast ...
  rainHours: 6, // ... within this many hours after the watering time
};

export function validFarm(f) {
  const n = (k, lo, hi) => Number.isFinite(f?.[k]) && f[k] >= lo && f[k] <= hi;
  let tzOk = false;
  try { tzOk = typeof f?.tz === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: f.tz }); } catch {}
  return tzOk && n('lat', -90, 90) && n('lon', -180, 180) && n('flow', 0.1, 1000) && n('price', 0, 1000) && n('rainProb', 0, 100) && n('rainMm', 0, 500) && n('rainHours', 1, 48);
}

export function validSchedule(s, plotIds) {
  return !!s && plotIds.includes(s.plot) && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.time ?? '') &&
    Number.isInteger(s.minutes) && s.minutes >= 1 && s.minutes <= 120 && // the board cuts the pump at 120 min
    Array.isArray(s.days) && s.days.length > 0 && s.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) && new Set(s.days).size === s.days.length;
}

// Local wall-clock parts of an instant in the farm's time zone.
export function localParts(ms, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
    .formatToParts(ms).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}

// Is today's run of this schedule due (time passed) at `now`? Returns the local date key or null.
export function dueToday(schedule, now, tz) {
  const { date, time, dow } = localParts(now, tz);
  return schedule.days.includes(dow) && time >= schedule.time ? date : null;
}

// Forecast in Open-Meteo hourly form: { time: ['2026-12-11T06:00', ...], precipitation_probability: [...], precipitation: [...] } in farm local time.
// Returns { rain: bool, prob, mm } for the hours [at, at + hours).
export function rainCheck(hourly, dateKey, hhmm, farm) {
  if (!hourly?.time?.length) return null; // no forecast: caller waters as planned
  const start = `${dateKey}T${hhmm.slice(0, 2)}:00`;
  const i = hourly.time.findIndex((t) => t >= start);
  if (i < 0) return null;
  const prob = Math.max(...hourly.precipitation_probability.slice(i, i + farm.rainHours).map((v) => v ?? 0));
  const mm = Math.round(hourly.precipitation.slice(i, i + farm.rainHours).reduce((a, v) => a + (v ?? 0), 0) * 10) / 10;
  return { rain: prob >= farm.rainProb || mm >= farm.rainMm, prob, mm };
}

export const litres = (minutes, farm) => Math.round(minutes * farm.flow);
export const cost = (l, farm) => Math.round((l / 1000) * farm.price * 100) / 100;
