'use client';
import { useEffect, useState } from 'react';
import { soilStatus, tempStatus, humidityStatus } from '../lib/status.js';

const METRICS = [
  { key: 'soil', label: 'ความชื้นในดิน', unit: '%', status: soilStatus, color: '#2b6cb0' },
  { key: 'temp', label: 'อุณหภูมิ', unit: '°C', status: tempStatus, color: '#dd6b20' },
  { key: 'humidity', label: 'ความชื้นในอากาศ', unit: '%', status: humidityStatus, color: '#319795' },
];

function Spark({ values, color, label }) {
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 100},${38 - ((v - min) / span) * 36}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={`${label} ย้อนหลัง 24 ชั่วโมง ต่ำสุด ${min} สูงสุด ${max}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function Dashboard() {
  const [plots, setPlots] = useState(null);
  const [error, setError] = useState(false);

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

  return (
    <main>
      <h1>ฟาร์มอัจฉริยะ</h1>
      <p className="sub">
        สภาพแปลงตอนนี้ อัปเดตทุก 10 วินาที (ข้อมูลจำลอง)
        {plots && ` · ล่าสุด ${new Date(plots[0].latest.time).toLocaleTimeString('th-TH')}`}
      </p>
      {error && <p className="err" role="alert">โหลดข้อมูลไม่สำเร็จ กำลังลองใหม่…</p>}
      {!plots && !error && <p>กำลังโหลด…</p>}
      <div className="plots">
        {plots?.map((p) => (
          <section className="plot" key={p.id} aria-labelledby={`plot-${p.id}`}>
            <h2 id={`plot-${p.id}`}>{p.name}</h2>
            {METRICS.map((m) => {
              const v = p.latest[m.key];
              const s = m.status(v);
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
