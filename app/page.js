'use client';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Sprout, Droplets, Thermometer, Bell, House, Map as MapIcon, Leaf, Cloud, CloudSun, Sun, CloudRain, Wheat, CircleCheck, Box, Square } from 'lucide-react';
import { status, alertsFor, worstLevel, DEFAULT_THRESHOLDS } from '../lib/status.js';

const METRICS = [
  { key: 'soil', label: 'ความชื้นในดิน', unit: '%', color: '#2b6cb0', icon: Droplets },
  { key: 'temp', label: 'อุณหภูมิ', unit: '°C', color: '#dd6b20', icon: Thermometer },
  { key: 'humidity', label: 'ความชื้นในอากาศ', unit: '%', color: '#319795', icon: Cloud },
];
const NAV = [
  { href: '#top', icon: House, label: 'ภาพรวม' },
  { href: '#map', icon: MapIcon, label: 'แผนที่' },
  { href: '#alerts', icon: Bell, label: 'แจ้งเตือน' },
  { href: '#plots', icon: Leaf, label: 'แปลงปลูก' },
];
const LABEL = Object.fromEntries(METRICS.map((m) => [m.key, m]));
const LEVEL_TEXT = { ok: 'ปกติ', warn: 'ควรดู', bad: 'ต้องจัดการ' };
const STORE = 'farm-thresholds';
// WebGL only runs in the browser.
const Farm3D = dynamic(() => import('./Farm3D.js'), { ssr: false, loading: () => <div className="farm3d loading">กำลังโหลดภาพ 3 มิติ…</div> });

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
      <defs>
        <pattern id="rows" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="3" height="3" fill="#4f7a3a" /><rect width="1.2" height="3" fill="#5f8c45" />
        </pattern>
      </defs>
      <rect width="100" height="60" rx="2" fill="url(#rows)" />
      {plots.map((p) => {
        const level = worstLevel(alertsFor(p.latest, th));
        const { x, y, w, h } = p.area;
        return (
          <a key={p.id} href={`#plot-${p.id}`} aria-label={`${p.name}: ${LEVEL_TEXT[level]}`}>
            <rect x={x} y={y} width={w} height={h} rx="1.5" className={`area ${level}`} />
            <rect x={x + w / 2 - 14} y={y + h / 2 - 7} width="28" height="13" rx="2.5" className="pill" />
            <text x={x + w / 2} y={y + h / 2 - 1} className="area-name">{p.name.split(' – ')[1]}</text>
            <text x={x + w / 2} y={y + h / 2 + 4} className={`area-level ${level}`}>{LEVEL_TEXT[level]}</text>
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
    <details className="settings" id="settings">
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

  const [view, setView] = useState('3d');
  const levels = useMemo(() => Object.fromEntries((plots ?? []).map((p) => [p.id, worstLevel(alertsFor(p.latest, th))])), [plots, th]);
  const pick = (id) => document.getElementById(`plot-${id}`)?.scrollIntoView({ block: 'start' });
  const avg = (k) => plots && Math.round((plots.reduce((n, p) => n + p.latest[k], 0) / plots.length) * 10) / 10;
  const soilAvg = avg('soil'), tempAvg = avg('temp'), humAvg = avg('humidity');
  const updated = plots && new Date(plots[0].latest.time);

  return (
    <div className="shell">
      <nav className="side" aria-label="เมนูหลัก">
        <div className="brand"><Sprout aria-hidden="true" /> ฟาร์มอัจฉริยะ</div>
        <ul>
          {NAV.map((n, i) => (
            <li key={n.href}><a href={n.href} className={i === 0 ? 'active' : undefined}><n.icon aria-hidden="true" />{n.label}</a></li>
          ))}
        </ul>
        <div className="side-card">
          <Wheat aria-hidden="true" />
          <p>ตอนนี้ใช้<b>ข้อมูลจำลอง</b> จะเปลี่ยนเป็นค่าจากเซนเซอร์จริงเมื่อติดตั้งอุปกรณ์</p>
        </div>
      </nav>

      <main id="top">
        <header className="head">
          <div>
            <h1>ภาพรวมฟาร์ม</h1>
            <p className="sub">
              {updated
                ? `${updated.toLocaleDateString('th-TH', { dateStyle: 'long' })} · อัปเดตล่าสุด ${updated.toLocaleTimeString('th-TH')} (ทุก 10 วินาที)`
                : 'กำลังโหลด…'}
            </p>
          </div>
        </header>
        {error && <p className="err" role="alert">โหลดข้อมูลไม่สำเร็จ กำลังลองใหม่…</p>}

        {plots && (
          <>
            <div className="kpis">
              <Kpi icon={Sprout} label="แปลงทั้งหมด" value={plots.length} note="กำลังติดตาม" />
              <Kpi icon={Droplets} label="ความชื้นดินเฉลี่ย" value={`${soilAvg}%`} note={status('soil', soilAvg, th).text} level={status('soil', soilAvg, th).level} />
              <Kpi icon={Thermometer} label="อุณหภูมิเฉลี่ย" value={`${tempAvg}°C`} note={status('temp', tempAvg, th).text} level={status('temp', tempAvg, th).level} />
              <Kpi icon={Bell} label="เรื่องที่ต้องดู" value={alerts.length} note={alerts.length ? 'ดูรายการด้านล่าง' : 'ทุกอย่างปกติ'} level={worstLevel(alerts)} />
            </div>

            <div className="grid">
              <section className="card map-card" id="map" aria-labelledby="map-h">
                <div className="card-head">
                  <h2 id="map-h">แผนที่แปลง</h2>
                  <div className="seg" role="group" aria-label="มุมมองแผนที่">
                    <button type="button" aria-pressed={view === '3d'} onClick={() => setView('3d')}><Box aria-hidden="true" />3 มิติ</button>
                    <button type="button" aria-pressed={view === '2d'} onClick={() => setView('2d')}><Square aria-hidden="true" />2 มิติ</button>
                  </div>
                </div>
                {view === '3d' ? (
                  <>
                    <Farm3D plots={plots} levels={levels} levelText={LEVEL_TEXT} onPick={pick} onFail={() => setView('2d')} />
                    <p className="hint">ลากเพื่อหมุน · ถ่างนิ้วหรือเลื่อนลูกกลิ้งเพื่อซูม · แตะแปลงเพื่อดูรายละเอียด · สีดินยิ่งเข้มยิ่งชื้น</p>
                  </>
                ) : (
                  <FarmMap plots={plots} th={th} />
                )}
                <ul className="legend" aria-label="ความหมายของสี">
                  <li><i className="dot ok" />ปกติ</li><li><i className="dot warn" />ควรดู</li><li><i className="dot bad" />ต้องจัดการ</li>
                </ul>
              </section>

              <div className="stack">
                <section className="card weather" aria-labelledby="weather-h">
                  <h2 id="weather-h">อากาศในฟาร์มตอนนี้</h2>
                  <div className="weather-now">
                    {(() => { const W = tempAvg > 32 ? Sun : humAvg > 85 ? CloudRain : CloudSun; return <W className="weather-icon" aria-hidden="true" />; })()}
                    <div>
                      <div className="big">{tempAvg}°C</div>
                      <div className="muted">ความชื้นอากาศ {humAvg}%</div>
                    </div>
                  </div>
                  <p className={`status ${status('temp', tempAvg, th).level}`}>{status('temp', tempAvg, th).text}</p>
                </section>

                <section className="card" id="alerts" aria-labelledby="alert-h" aria-live="polite">
                  <h2 id="alert-h">แจ้งเตือนล่าสุด {alerts.length > 0 && <span className="count">{alerts.length}</span>}</h2>
                  {alerts.length === 0 ? (
                    <p className="ok all-ok"><CircleCheck aria-hidden="true" /> ทุกแปลงปกติดี ไม่มีอะไรต้องทำ</p>
                  ) : (
                    <ul className="alerts">
                      {alerts.map((a) => (
                        <li key={a.plot.id + a.metric} className={a.level}>
                          <a href={`#plot-${a.plot.id}`}>{a.plot.name}</a>
                          <span>{a.text} ({LABEL[a.metric].label} {a.value}{LABEL[a.metric].unit})</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <Settings th={th} setTh={setTh} />
                </section>
              </div>
            </div>

            <h2 className="section-h" id="plots">แปลงปลูก</h2>
            <div className="plots">
              {plots.map((p) => (
                <section className="card plot" key={p.id} id={`plot-${p.id}`} aria-labelledby={`plot-h-${p.id}`}>
                  <h3 id={`plot-h-${p.id}`}>{p.name}</h3>
                  {METRICS.map((m) => {
                    const v = p.latest[m.key];
                    const s = status(m.key, v, th);
                    return (
                      <div className="metric" key={m.key}>
                        <span className="label"><m.icon aria-hidden="true" className="i-sm" />{m.label}</span>
                        <span className="value">{v}{m.unit}</span>
                        <span className={`status ${s.level}`}>{s.text}</span>
                        <Spark values={p.history.map((h) => h[m.key])} color={m.color} label={m.label} />
                      </div>
                    );
                  })}
                </section>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, note, level = 'ok' }) {
  return (
    <div className="card kpi">
      <span className="kpi-icon"><Icon aria-hidden="true" /></span>
      <div>
        <div className="label">{label}</div>
        <div className="kpi-value">{value}</div>
        <div className={`kpi-note ${level}`}>{note}</div>
      </div>
    </div>
  );
}
