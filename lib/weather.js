// Hourly rain forecast from Open-Meteo (free, no API key): https://open-meteo.com/en/docs
const cache = new Map();
const TTL = 30 * 60_000;

export async function getForecast({ lat, lon }) {
  const key = `${lat},${lon}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=precipitation_probability,precipitation,temperature_2m&timezone=auto&forecast_days=3`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const { hourly } = await r.json();
    if (!Array.isArray(hourly?.time)) throw new Error('bad forecast');
    cache.set(key, { at: Date.now(), data: hourly });
    return hourly;
  } catch {
    return hit?.data ?? null; // stale beats nothing; null means "water as planned"
  }
}
