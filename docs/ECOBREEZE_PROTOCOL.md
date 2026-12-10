# ECOBREEZE Device Protocol Specification (`v1.0`)

**Protocol Name:** `ECOBREEZE`  
**Protocol Version:** `1.0`  
**Supported Transport Media:** Wi-Fi ONLY (Local Wi-Fi HTTP/mDNS Gateway & Cloud MQTT over TLS 1.2+)  
**Bluetooth Status:** Explicitly disabled / unsupported (no BLE or Web Bluetooth).

This specification allows any compatible ESP32-based controller (specifically **ESP32-S2**, **ESP32**, **ESP32-S3**, **ESP32-C3**) running ECOBREEZE-compliant firmware to be discovered, authenticated, monitored, and controlled without modifying dashboard source code.

---

## 1. Supported Hardware Architecture

ECOBREEZE targets only the defined project bill of materials:
- ESP32-S2 Development Board (Wi-Fi MCU)
- DHT11 Temperature and Humidity Sensor (`dht11_temperature`, `dht11_humidity`)
- 12V DC Gear Motor driven via L298N Motor Driver (`l298n_pwm`) & Relay Module (`relay_switch`)
- Mini Solar Panel / Breadboard / Jumper Wires / Multimeter (field testing)

**Important Constraints:**
- `commandedPwmPercent` (`0–100`) represents the commanded L298N duty cycle only. No RPM feedback sensor exists; measured RPM MUST NEVER be inferred from PWM.
- No liquid-level telemetry or unsupported sensors are part of ECOBREEZE v1.0.

---

## 2. Wi-Fi Discovery & Strict Compatibility Verification

ECOBREEZE MUST NOT act as a generic LAN scanner. Generic devices (phones, laptops, smart TVs, routers, printers, or unrelated ESP32 sketches) are rejected automatically.

### 2.1 Local Network Discovery (`_ecobreeze._tcp.local`)
1. The ECOBREEZE backend gateway issues a multicast DNS-SD PTR query on `224.0.0.251:5353` for `_ecobreeze._tcp.local`.
2. Compatible ESP32 firmware responds with SRV + TXT records containing:
   - `protocol=ECOBREEZE`
   - `version=1.0`
   - `id=<deviceId>`
   - `model=ESP32-S2`
   - `fw=<firmwareVersion>`
3. The backend immediately performs a direct HTTP verification handshake (`GET http://<host>:<port>/api/ecobreeze/v1/identity`) before exposing the device to the UI.
4. Any host without `protocol === "ECOBREEZE"`, supported `protocolVersion`, valid `deviceId`, `authIdentity`, and required capabilities (`dht11_temperature`, `l298n_pwm`, `auto_hysteresis`) is discarded.

### 2.2 Controlled Manual Address Fallback
When mDNS multicast is blocked by a router/VLAN or tested locally, an operator may supply an explicit host/IP address (e.g. `192.168.1.45:8080` or `http://192.168.1.45:8080`). The backend probes `/api/ecobreeze/v1/identity` and `/api/ecobreeze/v1/auth` and applies identical strict identity, version, capability, and cryptographic authentication validation before permitting connection.

### 2.3 Cloud Deployment Architecture (MQTT over TLS)
Because serverless functions on Vercel cannot hold long-lived TCP/MQTT sockets across invocations:
- **ESP32-S2** connects outbound via Wi-Fi router using **TLS 1.2+** (`mqtts://<broker>:8883`) to an MQTT broker (HiveMQ Cloud, AWS IoT Core, EMQX, or self-hosted Mosquitto TLS).
- A **persistent backend IoT worker / bridge service** subscribes to `ecobreeze/v1/devices/+/telemetry`, `ecobreeze/v1/devices/+/ack`, and `ecobreeze/v1/discovery/+`, authenticates messages, writes persistent state & fan operation cycles, and delivers live updates to the dashboard via SSE/WebSockets.
- Commands (`ecobreeze/v1/devices/{deviceId}/commands`) are published with QoS 1, a unique `commandId`, and an explicit acknowledgement timeout (`5000 ms`).

---

## 3. Authentication & Single-Device Atomic Policy

1. **Challenge-Response Authentication:**
   - Before establishing a session, the backend sends `POST /api/ecobreeze/v1/auth` with a random `nonce` and `timestamp`.
   - The ESP32 signs `ECOBREEZE|1.0|<deviceId>|<nonce>|<timestamp>` using HMAC-SHA256 with the shared device secret (`ECOBREEZE_DEVICE_AUTH_SECRET` or per-device provisioned key) and returns `{ authenticated: true, signature, authIdentity }`.
2. **Single Active Device Lock (Backend Enforced):**
   - Only **one** hardware device may hold an active lock per dashboard owner/instance at any instant.
   - Lock acquisition is serialized atomically on the server (`409 Conflict` returned immediately to concurrent tabs or requests attempting to connect a second device while locked).
   - Commands (`/api/hardware/command`), disconnects, and reconnects verify both the caller's signed HttpOnly owner session and the matching active `deviceId` lock.
   - Stale locks expire safely if hardware heartbeat fails beyond TTL or when explicitly disconnected.

---

## 4. Authoritative Control Authority (Avoiding Competing Loops)

- **Authoritative Hysteresis Controller:** The ESP32-S2 firmware owns the real-time `AUTO` hysteresis control loop (`temperature >= activationTempC` → fan ON; `temperature <= deactivationTempC` → fan OFF; deadband preserves previous state) and local safety fallback if Wi-Fi drops (`MANUAL` reverts to safe `AUTO` hysteresis if heartbeat exceeds watchdog timeout).
- **Dashboard Role:** The dashboard NEVER runs a parallel auto-control loop against real hardware telemetry. Instead, the dashboard sends `mode_command`, `threshold_update`, `fan_power`, and `pwm_command` messages to the ESP32 and updates displayed operational state from device acknowledgements (`command_ack`) and authoritative device `telemetry`.

---

## 5. Structured Protocol Messages (13 Message Types)

All messages carry the standard envelope:
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "<message_type>",
  "deviceId": "esp32s2-lab-01",
  "messageId": "msg-uuid-or-seq",
  "timestamp": "2026-12-10T10:00:00.000Z"
}
```

### 5.1 `discovery` (Device Discovery Announcement)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "discovery",
  "deviceId": "esp32s2-lab-01",
  "messageId": "disc-001",
  "timestamp": "2026-12-10T10:00:00.000Z",
  "service": "_ecobreeze._tcp",
  "port": 8080,
  "transport": "local_wifi_http"
}
```

### 5.2 `identification` (Device Identity & Capabilities)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "identification",
  "deviceId": "esp32s2-lab-01",
  "messageId": "id-001",
  "timestamp": "2026-12-10T10:00:00.000Z",
  "deviceName": "ECOBREEZE Unit 01",
  "hardwareModel": "ESP32-S2",
  "firmwareVersion": "1.0.0",
  "authIdentity": "ecobreeze-hmac-sha256",
  "capabilities": [
    "dht11_temperature",
    "dht11_humidity",
    "l298n_pwm",
    "relay_switch",
    "auto_hysteresis",
    "manual_override"
  ],
  "operatingState": {
    "operatingMode": "AUTO",
    "motorOn": false,
    "commandedPwmPercent": 0,
    "activationTempC": 30,
    "deactivationTempC": 28
  }
}
```

### 5.3 `authentication` (Challenge / Response)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "authentication",
  "deviceId": "esp32s2-lab-01",
  "messageId": "auth-001",
  "timestamp": "2026-12-10T10:00:00.000Z",
  "nonce": "9f2a4c...",
  "signature": "hmac-sha256-hex"
}
```

### 5.4 `connection_establishment` (Session Handshake Confirmed)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "connection_establishment",
  "deviceId": "esp32s2-lab-01",
  "messageId": "conn-001",
  "timestamp": "2026-12-10T10:00:01.000Z",
  "sessionToken": "session-id",
  "leaseTtlMs": 45000,
  "transport": "local_wifi_http"
}
```

### 5.5 `telemetry` (Sensor & Actuator State Publication)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "telemetry",
  "deviceId": "esp32s2-lab-01",
  "messageId": "tel-104",
  "timestamp": "2026-12-10T10:00:03.000Z",
  "temperatureC": 31.2,
  "humidityPercent": 54.0,
  "fanOn": true,
  "commandedPwmPercent": 70,
  "operatingMode": "AUTO",
  "activationTempC": 30.0,
  "deactivationTempC": 28.0,
  "uptimeSeconds": 4820,
  "sensorValid": true,
  "healthStatus": "healthy"
}
```
When the DHT11 fails or is unplugged, `sensorValid` MUST be `false`, `temperatureC` and `humidityPercent` MUST be `null`, and `healthStatus` reports `"sensor_fault"` or `"degraded"`.

### 5.6 `fan_power` (Manual Fan ON/OFF Command)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "fan_power",
  "deviceId": "esp32s2-lab-01",
  "messageId": "cmd-201",
  "commandId": "cmd-201",
  "timestamp": "2026-12-10T10:01:00.000Z",
  "motorOn": true
}
```

### 5.7 `pwm_command` (L298N PWM Duty Cycle Command)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "pwm_command",
  "deviceId": "esp32s2-lab-01",
  "messageId": "cmd-202",
  "commandId": "cmd-202",
  "timestamp": "2026-12-10T10:01:05.000Z",
  "commandedPwmPercent": 80
}
```

### 5.8 `mode_command` (Operating Mode Switch)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "mode_command",
  "deviceId": "esp32s2-lab-01",
  "messageId": "cmd-203",
  "commandId": "cmd-203",
  "timestamp": "2026-12-10T10:01:10.000Z",
  "operatingMode": "MANUAL"
}
```

### 5.9 `threshold_update` (Hysteresis Configuration Update)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "threshold_update",
  "deviceId": "esp32s2-lab-01",
  "messageId": "cmd-204",
  "commandId": "cmd-204",
  "timestamp": "2026-12-10T10:01:15.000Z",
  "activationTempC": 31.0,
  "deactivationTempC": 28.5
}
```

### 5.10 `heartbeat` (Keepalive / Liveness Ping)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "heartbeat",
  "deviceId": "esp32s2-lab-01",
  "messageId": "hb-501",
  "timestamp": "2026-12-10T10:01:20.000Z",
  "uptimeSeconds": 4900,
  "wifiRssiDbm": -58
}
```

### 5.11 `command_ack` (Command Execution Acknowledgement)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "command_ack",
  "deviceId": "esp32s2-lab-01",
  "messageId": "ack-201",
  "commandId": "cmd-201",
  "timestamp": "2026-12-10T10:01:00.120Z",
  "accepted": true,
  "error": null,
  "operatingState": {
    "operatingMode": "MANUAL",
    "motorOn": true,
    "commandedPwmPercent": 80,
    "activationTempC": 31.0,
    "deactivationTempC": 28.5
  }
}
```

### 5.12 `error_report` (Device / Sensor / Control Error)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "error_report",
  "deviceId": "esp32s2-lab-01",
  "messageId": "err-012",
  "timestamp": "2026-12-10T10:02:00.000Z",
  "code": "DHT11_READ_FAILED",
  "severity": "critical",
  "message": "DHT11 checksum failure on GPIO 4"
}
```

### 5.13 `disconnect` (Graceful Session Termination)
```json
{
  "protocol": "ECOBREEZE",
  "protocolVersion": "1.0",
  "type": "disconnect",
  "deviceId": "esp32s2-lab-01",
  "messageId": "disc-099",
  "timestamp": "2026-12-10T10:05:00.000Z",
  "reason": "operator_disconnect"
}
```
