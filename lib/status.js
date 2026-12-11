// Plain-Thai status so non-farmers understand each value at a glance.
export const DEFAULT_THRESHOLDS = {
  soil: { low: 30, high: 80 },
  temp: { low: 15, high: 35 },
  humidity: { low: 40, high: 90 },
};

const RULES = {
  soil: {
    low: ['bad', { th: 'ดินแห้ง ควรรดน้ำ', en: 'Dry soil, water now' }],
    high: ['warn', { th: 'ดินแฉะเกินไป', en: 'Soil too wet' }],
    ok: { th: 'ดินชื้นพอดี', en: 'Soil moisture is good' },
  },
  temp: {
    low: ['warn', { th: 'อากาศเย็นเกินไป', en: 'Too cold' }],
    high: ['bad', { th: 'ร้อนมาก พืชอาจเหี่ยว', en: 'Very hot, plants may wilt' }],
    ok: { th: 'อุณหภูมิเหมาะสม', en: 'Temperature is good' },
  },
  humidity: {
    low: ['warn', { th: 'อากาศแห้ง', en: 'Dry air' }],
    high: ['warn', { th: 'อากาศชื้นมาก ระวังเชื้อรา', en: 'Very humid, watch for mould' }],
    ok: { th: 'ความชื้นอากาศปกติ', en: 'Air humidity is normal' },
  },
};

export function status(metric, v, th = DEFAULT_THRESHOLDS, lang = 'th') {
  const r = RULES[metric], t = th[metric];
  const [level, text] = v < t.low ? r.low : v > t.high ? r.high : ['ok', r.ok];
  return { level, text: text[lang] };
}

const RANK = { ok: 0, warn: 1, bad: 2 };

// Every non-ok metric of a plot, worst first.
export function alertsFor(latest, th = DEFAULT_THRESHOLDS, lang = 'th') {
  return Object.keys(RULES)
    .map((m) => ({ metric: m, value: latest[m], ...status(m, latest[m], th, lang) }))
    .filter((a) => a.level !== 'ok')
    .sort((a, b) => RANK[b.level] - RANK[a.level]);
}

export const worstLevel = (alerts) => alerts[0]?.level ?? 'ok';

// Server-side check for thresholds sent by a browser.
export const validThresholds = (th) =>
  !!th && typeof th === 'object' &&
  Object.keys(DEFAULT_THRESHOLDS).every((k) => Number.isFinite(th[k]?.low) && Number.isFinite(th[k]?.high) && th[k].low < th[k].high);
