# ฟาร์มอัจฉริยะ (Smart Farm IoT)

Web app for watching farm plots: soil moisture, temperature and air humidity, in plain Thai so anyone can read it.

Steps 1–2 of 4: dashboard, farm map and alerts with adjustable thresholds, using **simulated** sensor data (`lib/sim.js`). Real ESP32 sensors over MQTT replace it in step 4.

```bash
npm install
npm run dev     # http://localhost:3000
npm test
```

- `lib/sim.js` – fake sensor readings per plot
- `lib/status.js` – thresholds and plain-Thai status text
- `app/api/readings` – JSON: latest reading + 24h history per plot
- `app/page.js` – dashboard, refreshes every 10 s
