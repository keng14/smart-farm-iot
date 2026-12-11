# ฟาร์มอัจฉริยะ · Smart Farm

Web app for watching farm plots (soil moisture, temperature, air humidity) in plain Thai or English, on phone, tablet or PC. Plots with an ESP32 board show live sensor data; plots without one show **simulated** data. Board wiring and code: [firmware/README.md](firmware/README.md) (Thai).

**Live demo:** https://keng14.github.io/smart-farm-iot/ (runs fully in your browser with simulated data; sign in as `ken`, `mali` or `somchai`, password `demo1234`). The real app below needs a Node server, so GitHub Pages only hosts this demo. Rebuild it with `npm run demo` after UI changes. `node scripts/how-video.mjs [dir]` records the "how it works" animation as MP4s for social media (9:16 and 16:9; needs Playwright's Chromium and ffmpeg).

```bash
npm install
npm run dev     # http://localhost:3000
npm test
```

First visit: choose a language, then create the **owner** account (first-run setup). The owner adds managers and workers from the Team section.

| Role | Sees | Can change |
|------|------|-----------|
| Owner | all plots | alert limits, team, devices, watering schedules, planting calendar, farm settings, send report |
| Manager | all plots | alert limits, watering schedules, planting calendar, report preview |
| Worker | only assigned plots | "water now" on their plots |

Data lives in SQLite at `data/farm.db` (set `FARM_DB` to move it). Needs Node 22.5+ (built-in `node:sqlite`).

## Weekly report (LINE or email)

Every Monday from 07:00 farm time the app sends a weekly summary (average, highest, lowest per plot, water used and cost, crops and days to harvest). Owners and managers can preview it in the app; the owner can press "Send now". Turn a channel on with server environment variables (either or both):

| Channel | Variables | Where to get them |
|---|---|---|
| LINE | `LINE_CHANNEL_TOKEN`, `LINE_TO` | Create a Messaging API channel at developers.line.biz (LINE Official Account). Token: channel's *Messaging API* tab, "Channel access token". `LINE_TO`: your user ID (*Basic settings* tab, starts with `U`) or a group ID the bot is in. Add the bot as a friend first. |
| Email | `RESEND_API_KEY`, `REPORT_EMAIL_FROM`, `REPORT_EMAIL_TO` | resend.com API key; `FROM` must be on a domain you verified there; `TO` can list several addresses separated by commas. |

`REPORT_LANG=en` sends in English (default Thai). LINE Notify was shut down in 2025, so LINE goes through the Messaging API.

Installable as an app (PWA): open the site on a phone, then "Add to Home Screen". Pages open offline; farm data needs a connection.

- `lib/sim.js` – simulated sensor readings
- `lib/status.js` – thresholds and status text
- `lib/i18n.js` – every Thai/English string
- `lib/auth.js`, `lib/db.js`, `lib/session.js` – accounts, roles, sessions
- `app/api/*` – readings (role-filtered), thresholds, users, login/logout/setup
- `lib/watering.js`, `lib/wateringStore.js`, `lib/weather.js` – schedules, rain postpone (Open-Meteo), history, cost
- `lib/calendar.js`, `lib/report.js` – planting calendar, weekly report and its LINE/email sending
- `lib/devices.js`, `app/api/device` – ESP32 keys, readings upload with backfill, pump commands
- `firmware/smart_farm` – ESP32 code; `scripts/device-sim.mjs` – pretend board for testing
- `app/page.js` – language picker, login, guide, dashboard, watering, team, devices
- `app/Farm3D.js` – Three.js farm view
