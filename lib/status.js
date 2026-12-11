// Plain-Thai status so non-farmers understand each value at a glance.
export const DEFAULT_THRESHOLDS = {
  soil: { low: 30, high: 80 },
  temp: { low: 15, high: 35 },
  humidity: { low: 40, high: 90 },
};

const RULES = {
  soil: { low: ['bad', 'ดินแห้ง ควรรดน้ำ'], high: ['warn', 'ดินแฉะเกินไป'], ok: 'ดินชื้นพอดี' },
  temp: { low: ['warn', 'อากาศเย็นเกินไป'], high: ['bad', 'ร้อนมาก พืชอาจเหี่ยว'], ok: 'อุณหภูมิเหมาะสม' },
  humidity: { low: ['warn', 'อากาศแห้ง'], high: ['warn', 'อากาศชื้นมาก ระวังเชื้อรา'], ok: 'ความชื้นอากาศปกติ' },
};

export function status(metric, v, th = DEFAULT_THRESHOLDS) {
  const r = RULES[metric], t = th[metric];
  const [level, text] = v < t.low ? r.low : v > t.high ? r.high : ['ok', r.ok];
  return { level, text };
}

const RANK = { ok: 0, warn: 1, bad: 2 };

// Every non-ok metric of a plot, worst first.
export function alertsFor(latest, th = DEFAULT_THRESHOLDS) {
  return Object.keys(RULES)
    .map((m) => ({ metric: m, value: latest[m], ...status(m, latest[m], th) }))
    .filter((a) => a.level !== 'ok')
    .sort((a, b) => RANK[b.level] - RANK[a.level]);
}

export const worstLevel = (alerts) => alerts[0]?.level ?? 'ok';
