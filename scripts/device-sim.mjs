// Pretends to be an ESP32 board so the app can be tested without hardware.
// Same protocol as firmware/smart_farm: POST /api/device with buffered readings, runs pump commands.
//
//   node scripts/device-sim.mjs <app-url> <device-key> <plot> [--every 60] [--offline-after 5 --offline-for 10] [--fast]
//
// --every N           seconds between readings (default 60, like the board)
// --offline-after N   after N readings, pretend the internet is down ...
// --offline-for M     ... for M readings, then send the backlog
// --fast              pump minutes count as seconds
import { PLOTS, reading } from '../lib/sim.js';

const [url, key, plotId = 'A', ...rest] = process.argv.slice(2);
if (!url || !key) { console.error('usage: node scripts/device-sim.mjs <app-url> <device-key> <plot> [--every 60] [--offline-after N --offline-for M] [--fast]'); process.exit(1); }
const opt = (name, d) => { const i = rest.indexOf(`--${name}`); return i < 0 ? d : Number(rest[i + 1]); };
const every = opt('every', 60), offAfter = opt('offline-after', -1), offFor = opt('offline-for', 0), fast = rest.includes('--fast');
const plot = PLOTS.find((p) => p.id === plotId) ?? PLOTS[0];

const buffer = [];
let n = 0, done = [], lastStarted = null;
const log = (...a) => console.log(new Date().toLocaleTimeString(), ...a);

async function tick() {
  n++;
  const { soil, temp, humidity } = reading(plot, Date.now());
  buffer.push({ at: Date.now(), soil, temp, humidity });
  const offline = offAfter >= 0 && n > offAfter && n <= offAfter + offFor;
  if (offline) return log(`offline: ${buffer.length} readings waiting`);
  while (buffer.length) {
    const batch = buffer.slice(0, 100);
    const r = await fetch(`${url}/api/device`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ readings: batch, done }) }).catch((e) => ({ ok: false, status: e.message }));
    if (!r.ok) return log('send failed:', r.status, r.json ? await r.json().catch(() => '') : '');
    const res = await r.json();
    buffer.splice(0, batch.length); done = [];
    log(`sent ${batch.length}, new ${res.saved}`);
    if (res.pump && res.pump.id !== lastStarted) {
      lastStarted = res.pump.id;
      const ms = res.pump.minutes * (fast ? 1000 : 60_000);
      log(`PUMP ON for ${res.pump.minutes} min (command ${res.pump.id})`);
      setTimeout(() => { log(`PUMP OFF (command ${res.pump.id})`); done.push(res.pump.id); }, ms);
    }
  }
}
tick();
setInterval(tick, every * 1000);
