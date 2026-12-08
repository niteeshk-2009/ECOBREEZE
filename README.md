# ECOBREEZE — Smart Temperature-Controlled Cooling System

**ECOBREEZE** is a smart temperature-controlled automatic fan monitoring and control dashboard built with Next.js, TypeScript, Tailwind CSS, Recharts, Framer Motion, and `next-themes`.

> **Hardware-First Operation**
>
> The dashboard starts in **Hardware Mode (`HARDWARE DISCONNECTED`)** awaiting physical ESP32-S2 telemetry without fabricating readings. An optional **Demo Mode** can be explicitly enabled in **Settings** to preview temperature/humidity charts, hysteresis regulation, and manual PWM commands.

---

## Hardware Component List

The dashboard is strictly scoped to the verified project hardware:

1. **ESP32-S2 Development Board** — Main controller & future telemetry host
2. **DHT11 Temperature and Humidity Sensor** — Ambient temperature (°C) and relative humidity (%)
3. **DC Gear Motor 12V** — Primary cooling fan actuator (no RPM/tachometer sensor)
4. **L298N Motor Driver** — Motor switching and commanded PWM drive stage
5. **Relay Module** — Available switching component
6. **Breadboard** — Prototyping interconnect platform
7. **Mini Solar Panel** — Available power component (no voltage/current telemetry hardware)
8. **Multimeter** — Manual electrical testing (not dashboard telemetry)
9. **Jumper Wires** — Signal and power routing

---

## Software Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **UI Primitives:** shadcn/ui-style components (Radix UI + CVA)
- **Icons:** Lucide React + custom ECOBREEZE SVG mark
- **Charts:** Recharts
- **Animations:** Framer Motion + reduced-motion-safe CSS transitions
- **Theme Management:** `next-themes` (Midnight-Blue Dark Mode & Crisp Light Mode)
- **Deployment Target:** Vercel
- **Version Control:** GitHub

---

## Features

- **Overview (`/`):** Hardware connection panel & system status summary (`AUTO`/`MANUAL`, hardware connection, fan status, system condition), 3 metric cards (Temperature, Humidity, Motor Status), side-by-side `1h`/`6h`/`24h` Temperature and Humidity history charts with non-overlapping threshold legend, Fan Operation summary, and Recent System Events.
- **Temperature (`/temperature`):** Live DHT11 temperature & humidity readings, `NORMAL / WARNING / HIGH` classification, hysteresis threshold configuration, and side-by-side temperature and humidity trend charts.
- **Fan Control (`/fan-control`):** Clearly separated **AUTO** (temperature hysteresis regulation) and **MANUAL** (ON/OFF switch and `0%–100%` commanded PWM override) controls with live motor summary. Controls remain disabled while hardware is disconnected.
- **Fan History (`/fan-history`):** Chronological record of fan ON/OFF cycles (start/stop timestamps, duration, mode, commanded PWM stored separately from measured RPM, activation reason, start/stop temperature), date filters (`Today`, `7 Days`, `30 Days`, `Custom Range`), summary cards, daily runtime bar chart, searchable/sortable table, and CSV export with strict Demo vs. Hardware record isolation.
- **Settings (`/settings`):** Temperature threshold configuration with validation, default operating mode & Celsius display preferences, optional **Demo Mode** toggle (Pause, Resume, Reset), and Dark/Light/System theme selection.

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

To run verification checks:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

---

## GitHub Setup

```bash
git init
git add .
git commit -m "ECOBREEZE smart cooling dashboard"
git branch -M main
git remote add origin https://github.com/<your-username>/ecobreeze-dashboard.git
git push -u origin main
```

---

## Vercel Deployment

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the default **Next.js** framework preset.
4. Deploy and verify the live URL.

---

## Future ESP32-S2 Integration Roadmap

The frontend isolates telemetry contracts (`src/types/sensor.ts`, `src/types/system.ts`), hysteresis control logic (`src/lib/control-logic.ts`), simulation (`src/lib/simulation.ts`), and the data provider interface (`TelemetryProvider` in `src/lib/hardware-provider.ts`):

1. **Firmware Telemetry Schema:** Implement ESP32-S2 firmware reporting DHT11 readings and L298N commanded PWM state matching `TelemetryReading`.
2. **Transport Layer:** Replace `Esp32HardwareProviderStub` with an authenticated telemetry transport once hardware wiring and electrical validation are finalized.
3. **Bench Calibration:** Verify motor start duty cycles and threshold hysteresis margins with the multimeter prior to connecting live loads.
