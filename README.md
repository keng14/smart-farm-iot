# ฟาร์มอัจฉริยะ · Smart Farm

Web app for watching farm plots (soil moisture, temperature, air humidity) in plain Thai or English, on phone, tablet or PC. Plots with an ESP32 board show live sensor data; plots without one show **simulated** data. Board wiring and code: [firmware/README.md](firmware/README.md) (Thai).

```bash
npm install
npm run dev     # http://localhost:3000
npm test
```

First visit: choose a language, then create the **owner** account (first-run setup). The owner adds managers and workers from the Team section.

| Role | Sees | Can change |
|------|------|-----------|
| Owner | all plots | alert limits, team, devices, watering schedules, farm settings |
| Manager | all plots | alert limits, watering schedules |
| Worker | only assigned plots | "water now" on their plots |

Data lives in SQLite at `data/farm.db` (set `FARM_DB` to move it). Needs Node 22.5+ (built-in `node:sqlite`).

Installable as an app (PWA): open the site on a phone, then "Add to Home Screen". Pages open offline; farm data needs a connection.

- `lib/sim.js` – simulated sensor readings
- `lib/status.js` – thresholds and status text
- `lib/i18n.js` – every Thai/English string
- `lib/auth.js`, `lib/db.js`, `lib/session.js` – accounts, roles, sessions
- `app/api/*` – readings (role-filtered), thresholds, users, login/logout/setup
- `lib/watering.js`, `lib/wateringStore.js`, `lib/weather.js` – schedules, rain postpone (Open-Meteo), history, cost
- `lib/devices.js`, `app/api/device` – ESP32 keys, readings upload with backfill, pump commands
- `firmware/smart_farm` – ESP32 code; `scripts/device-sim.mjs` – pretend board for testing
- `app/page.js` – language picker, login, guide, dashboard, watering, team, devices
- `app/Farm3D.js` – Three.js farm view
