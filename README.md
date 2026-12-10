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

Repository: `https://github.com/niteeshk-2009/ECOBREEZE`

```bash
git remote add origin https://github.com/niteeshk-2009/ECOBREEZE.git
git branch -M main
git push -u origin main
```

---

## Vercel Deployment & Environment Variables

1. Import `niteeshk-2009/ECOBREEZE` in [Vercel](https://vercel.com/new).
2. Keep the default **Next.js** framework preset (`npm run build`).
3. Configure environment variables (see `.env.example`):
   - `NEXT_PUBLIC_APP_URL` — Deployed URL (e.g. `https://ecobreeze.app`)
   - `ECOBREEZE_SESSION_SECRET` — 32+ char HMAC signing secret for dashboard owner session locks
   - `ECOBREEZE_DEVICE_AUTH_SECRET` / `ECOBREEZE_DEVICE_SECRETS` — Shared or per-device HMAC-SHA256 pairing token matching `DEVICE_AUTH_SECRET` on the ESP32-S2
   - `ECOBREEZE_MQTT_BRIDGE_URL` & `ESP32_GATEWAY_TOKEN` — Persistent MQTT-over-TLS IoT bridge endpoint and bearer token for cloud-deployed ESP32 telemetry & command delivery
4. Deploy and verify `/`, `/temperature`, `/fan-control`, `/fan-history`, and `/settings`.
5. To attach `ecobreeze.app`, add the domain in **Vercel Project → Settings → Domains** and configure the DNS records (`A` / `CNAME`) provided by Vercel (`.app` enforces HTTPS via HSTS preload).

---

## ESP32-S2 Wi-Fi Integration & Deployment Architecture

ECOBREEZE connects exclusively over **Wi-Fi** (no Bluetooth):

- **Protocol Specification:** See `docs/ECOBREEZE_PROTOCOL.md` (`ECOBREEZE v1.0`, 13 structured messages, challenge-response HMAC-SHA256 authentication, and single-device session locking).
- **Reference Firmware:** Flash `firmware/esp32_ecobreeze/ecobreeze_esp32s2.ino` (see `firmware/esp32_ecobreeze/README.md` for GPIO wiring and provisioning).
- **Local Network Mode:** Run Next.js on a host connected to the same Wi-Fi router; the backend discovers `_ecobreeze._tcp.local` mDNS services or probes verified local device IPs directly.
- **Cloud / Vercel Mode:** Vercel serverless functions cannot reach private LAN IPs (`192.168.x.x`) or maintain permanent MQTT TCP sockets. Deploy a lightweight persistent IoT worker bridged over MQTT-over-TLS (`MQTT_BROKER_URL`) exposing `/devices` and `/devices/:id/command` via `ECOBREEZE_MQTT_BRIDGE_URL`, pushing authenticated telemetry to `/api/hardware/telemetry`.
- **Bench Verification:** Verify 12V motor start duty cycles, relay switching, and DHT11 pull-up integrity with a multimeter prior to powering physical loads.

