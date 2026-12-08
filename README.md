# SMART FAN — Temperature-Controlled Automatic Fan Dashboard

An industrial IoT monitoring and control interface for an **ESP32-S2 Temperature-Controlled Automatic Fan System**.

> **Current Development Status: Frontend Demo (`DEMO MODE — SIMULATED SENSOR DATA`)**
>
> Physical hardware is not connected yet. All telemetry, charts, threshold transitions, and motor PWM commands run through a deterministic frontend simulation layer designed to mirror the exact capabilities of the target hardware without fabricating unsupported metrics.

---

## Hardware Component List

The dashboard is strictly scoped to the verified project bill of materials:

1. **ESP32-S2 Development Board** — Main controller & future telemetry host
2. **DHT11 Temperature and Humidity Sensor** — Ambient temperature (°C) and relative humidity (%)
3. **Optical Liquid Level Sensor** — Discrete point detection (`Liquid Detected` / `Not Detected`)
4. **12V DC Gear Motor** — Cooling fan actuator (no RPM/tachometer sensor)
5. **L298N Motor Driver** — Motor switching and commanded PWM drive stage
6. **Relay Module** — Available switching component (wiring/application deferred to hardware integration)
7. **Breadboard** — Prototyping interconnect platform
8. **Mini Solar Panel** — Available power component (no voltage/current measurement hardware)
9. **Jumper Wires (M-M, F-F, M-F)** — Signal and power routing
10. **Multimeter** — Manual electrical testing (not dashboard telemetry)

---

## Software Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **UI Primitives:** shadcn/ui-style accessible components (Radix UI + CVA)
- **Icons:** Lucide React
- **Charts:** Recharts
- **Animations:** Framer Motion + reduced-motion-safe CSS transitions
- **Theme Management:** `next-themes` (Dark & Light control-room palettes)
- **Deployment Target:** Vercel
- **Version Control:** GitHub

---

## Features

- **System Overview (`/`):** Live system operating mode (`AUTO` / `MANUAL`), connection status (`Simulated` / `Disconnected`), motor status, system condition indicator, 4 sensor monitoring cards, temperature & humidity history charts (`1h` / `6h` / `24h`), fan operation panel, and recent system event log.
- **Temperature Monitoring (`/temperature`):** High-visibility DHT11 temperature & humidity readouts, `NORMAL / WARNING / HIGH` classification, dedicated temperature & humidity charts, and configurable hysteresis thresholds.
- **Fan Control (`/fan-control`):**
  - **AUTO Mode:** Hysteresis regulation (`>= activation` turns motor ON; `<= deactivation` turns motor OFF; deadband retains previous state).
  - **MANUAL Mode:** Direct ON/OFF switch and `0%–100%` commanded PWM output slider with clear manual-override notice.
- **Liquid Level Monitoring (`/liquid-level`):** Discrete two-state optical liquid-level indicator (`Liquid Detected` / `Not Detected`), sensor availability, last state-change timestamp, and filtered detection event log.
- **System Settings (`/settings`):** Threshold validation (`deactivation < activation`), default operating mode, Demo vs. Hardware Disconnected preview toggle, theme selector, layout density (`Comfortable` / `Compact`), and hardware scope reference.
- **Simulation Controls:** Pause, Resume, and Reset demonstration values directly from the top navigation bar.

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

To run lint and production build checks locally:

```bash
npm run lint
npm run build
```

---

## GitHub Setup

```bash
git init
git add .
git commit -m "Initial commit: Smart Fan IoT monitoring dashboard"
git branch -M main
git remote add origin https://github.com/<your-username>/smart-fan-dashboard.git
git push -u origin main
```

---

## Vercel Deployment

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the default **Next.js** framework preset (no custom environment variables or backend databases required at this stage).
4. Click **Deploy** and verify the live deployment URL.

---

## Future ESP32-S2 Integration Roadmap

The frontend cleanly isolates telemetry types (`src/types/sensor.ts`, `src/types/system.ts`), control logic (`src/lib/control-logic.ts`), simulation (`src/lib/simulation.ts`), and the data source contract (`TelemetryProvider` in `src/lib/hardware-provider.ts`):

1. **Firmware Telemetry Schema:** Implement ESP32-S2 firmware reading DHT11, optical liquid-level GPIO, and L298N PWM state matching the `TelemetryReading` TypeScript contract.
2. **Transport Implementation:** Replace `Esp32HardwareProviderStub` with an authenticated HTTP/WebSocket/MQTT client connected to the ESP32-S2 telemetry endpoint.
3. **Calibration & Safety:** Validate optical sensor logic polarity, relay module wiring, and hardware PWM deadbands on the bench using the multimeter before enabling remote actuation.
