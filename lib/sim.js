// Simulated sensors for plots without an ESP32 board (see firmware/README.md).
export const PLOTS = [
  // area: position on the farm map, in a 100 x 60 grid
  { id: 'A', name: 'แปลง A – ผักสลัด', offset: 0, area: { x: 4, y: 4, w: 44, h: 24 } },
  { id: 'B', name: 'แปลง B – พริก', offset: 2.1, area: { x: 52, y: 4, w: 44, h: 24 } },
  { id: 'C', name: 'แปลง C – มะเขือเทศ', offset: 4.2, area: { x: 4, y: 32, w: 92, h: 24 } },
];

const HOUR = 3600_000;

// Deterministic per timestamp so refreshes and history agree.
export function reading(plot, t) {
  const day = (t / HOUR / 24) * 2 * Math.PI; // daily cycle, no modulo so lines stay continuous
  const wobble = Math.sin(t / 600_000 + plot.offset) * 1.5;
  return {
    time: t,
    soil: Math.round(45 + 25 * Math.sin(day / 2 + plot.offset) + wobble), // %
    temp: Math.round((29 + 5 * Math.sin(day - 2) + wobble / 3) * 10) / 10, // °C
    humidity: Math.round(70 - 15 * Math.sin(day - 2) + wobble), // %
  };
}

export function history(plot, now = Date.now(), hours = 24, stepMin = 30) {
  const step = stepMin * 60_000;
  const end = Math.floor(now / step) * step;
  const out = [];
  for (let t = end - hours * HOUR; t <= end; t += step) out.push(reading(plot, t));
  if (end < now) out.push(reading(plot, now)); // latest point is live, not rounded
  return out;
}
