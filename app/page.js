'use client';
import { useEffect, useState } from 'react';
import { status, alertsFor, worstLevel, DEFAULT_THRESHOLDS } from '../lib/status.js';

const METRICS = [
  { key: 'soil', label: 'ความชื้นในดิน', unit: '%', color: '#2b6cb0' },
  { key: 'temp', label: 'อุณหภูมิ', unit: '°C', color: '#dd6b20' },
  { key: 'humidity', label: 'ความชื้นในอากาศ', unit: '%', color: '#319795' },
];
const LABEL = Object.fromEntries(METRICS.map((m) => [m.key, m]));
const LEVEL_TEXT = { ok: 'ปกติ', warn: 'ควรดู', bad: 'ต้องจัดการ' };
const STORE = 'farm-thresholds';

function Spark({ values, color, label }) {
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${38 - ((v - min) / span) * 36}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`${label} ย้อนหลัง 24 ชั่วโมง ต่ำสุด ${min} สูงสุด ${max}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function FarmMap({ plots, th }) {
  return (
    <svg className="map" viewBox="0 0 100 60" role="img" aria-label="แผนที่แปลงเกษตร">
      <rect width="100" height="60" rx="2" className="ground" />
      {plots.map((p) => {
        const level = worstLevel(alertsFor(p.latest, th));
        const { x, y, w, h } = p.area;
        return (
          <a key={p.id} href={`#plot-${p.id}`} aria-label={`${p.name}: ${LEVEL_TEXT[level]}`}>
            <rect x={x} y={y} width={w} height={h} rx="1.5" className={`area ${level}`} />
            <text x={x + w / 2} y={y + h / 2 - 1} className="area-name">{p.name.split(' – ')[1]}</text>
            <text x={x + w / 2} y={y + h / 2 + 5} className={`area-level ${level}`}>{LEVEL_TEXT[level]}</text>
          </a>
        );
      })}
    </svg>
  );
}

function Settings({ th, setTh }) {
  const [draft, setDraft] = useState(th);
  const [msg, setMsg] = useState('');
  useEffect(() => setDraft(th), [th]);
  const set = (m, k, v) => setDraft({ ...draft, [m]: { ...draft[m], [k]: v } });
  const save = (e) => {
    e.preventDefault();
    const next = {};
    for (const m of METRICS) {
      const low = Number(draft[m.key].low), high = Number(draft[m.key].high);
      if (!Number.isFinite(low) || !Number.isFinite(high) || draft[m.key].low === '' || draft[m.key].high === '' || low >= high)
        return setMsg(`${m.label}: ค่าต่ำสุดต้องน้อยกว่าค่าสูงสุด`);
      next[m.key] = { low, high };
    }
    setTh(next);
    setMsg('บันทึกแล้ว');
  };
  return (
    <details className="settings">
      <summary>ตั้งค่าเกณฑ์แจ้งเตือน</summary>
      <form onSubmit={save}>
        {METRICS.map((m) => (
          <fieldset key={m.key}>
            <legend>{m.label} ({m.unit})</legend>
            <label>ต่ำสุด <input type="number" step="any" value={draft[m.key].low} onChange={(e) => set(m.key, 'low', e.target.value)} /></label>
            <label>สูงสุด <input type="number" step="any" value={draft[m.key].high} onChange={(e) => set(m.key, 'high', e.target.value)} /></label>
          </fieldset>
        ))}
        <div className="buttons">
          <button type="submit">บันทึก</button>
          <button type="button" onClick={() => { setTh(DEFAULT_THRESHOLDS); setMsg('คืนค่าเริ่มต้นแล้ว'); }}>คืนค่าเริ่มต้น</button>
          <span role="status">{msg}</span>
        </div>
      </form>
    </details>
  );
}

export default function Dashboard() {
  const [plots, setPlots] = useState(null);
  const [error, setError] = useState(false);
  const [th, setThState] = useState(DEFAULT_THRESHOLDS);

  useEffect(() => {
    // shortcut: thresholds live in this browser only, move to the database when login exists
    try { const s = JSON.parse(localStorage.getItem(STORE)); if (s?.soil && s?.temp && s?.humidity) setThState(s); } catch {}
  }, []);
  const setTh = (t) => { setThState(t); localStorage.setItem(STORE, JSON.stringify(t)); };

  useEffect(() => {
    const load = () =>
      fetch('/api/readings')
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { setPlots(d); setError(false); })
        .catch(() => setError(true));
    load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, []);

  const alerts = plots?.flatMap((p) => alertsFor(p.latest, th).map((a) => ({ ...a, plot: p }))) ?? [];

  return (
    <main>
      <h1>ฟาร์มอัจฉริยะ</h1>
      <p className="sub">
        สภาพแปลงตอนนี้ อัปเดตทุก 10 วินาที (ข้อมูลจำลอง)
        {plots && ` · ล่าสุด ${new Date(plots[0].latest.time).toLocaleTimeString('th-TH')}`}
      </p>
      {error && <p className="err" role="alert">โหลดข้อมูลไม่สำเร็จ กำลังลองใหม่…</p>}
      {!plots && !error && <p>กำลังโหลด…</p>}

      {plots && (
        <div className="top">
          <section aria-labelledby="map-h">
            <h2 id="map-h">แผนที่ฟาร์ม</h2>
            <FarmMap plots={plots} th={th} />
          </section>
          <section aria-labelledby="alert-h" aria-live="polite">
            <h2 id="alert-h">แจ้งเตือน {alerts.length > 0 && <span className="count">{alerts.length}</span>}</h2>
            {alerts.length === 0 ? (
              <p className="ok all-ok">ทุกแปลงปกติดี ไม่มีอะไรต้องทำ</p>
            ) : (
              <ul className="alerts">
                {alerts.map((a) => (
                  <li key={a.plot.id + a.metric} className={a.level}>
                    <a href={`#plot-${a.plot.id}`}>{a.plot.name}</a>: {a.text} ({LABEL[a.metric].label} {a.value}{LABEL[a.metric].unit})
                  </li>
                ))}
              </ul>
            )}
            <Settings th={th} setTh={setTh} />
          </section>
        </div>
      )}

      <div className="plots">
        {plots?.map((p) => (
          <section className="plot" key={p.id} id={`plot-${p.id}`} aria-labelledby={`plot-h-${p.id}`}>
            <h2 id={`plot-h-${p.id}`}>{p.name}</h2>
            {METRICS.map((m) => {
              const v = p.latest[m.key];
              const s = status(m.key, v, th);
              return (
                <div className="metric" key={m.key}>
                  <span className="label">{m.label}</span>
                  <span className="value">{v}{m.unit}</span>
                  <span className={`status ${s.level}`}>{s.text}</span>
                  <Spark values={p.history.map((h) => h[m.key])} color={m.color} label={m.label} />
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </main>
  );
}
