# ECOBREEZE ESP32-S2 Reference Firmware

This sketch implements the official **ECOBREEZE Device Protocol v1.0** over **Wi-Fi ONLY** (no Bluetooth stack is enabled).

## Hardware Wiring (BOM-Aligned)

| Component | ESP32-S2 Pin | Notes |
|---|---|---|
| DHT11 Data | `GPIO 4` | Add 4.7kΩ–10kΩ pull-up resistor to 3.3V |
| L298N `ENA` (PWM) | `GPIO 5` | 20 kHz LEDC PWM duty cycle (`0–100%`) |
| L298N `IN1` | `GPIO 6` | Forward direction HIGH when fan ON |
| L298N `IN2` | `GPIO 7` | LOW for forward rotation |
| Relay Module `IN` | `GPIO 8` | Switches 12V DC rail to L298N / motor |
| Common Ground | `GND` | Tie ESP32-S2, L298N, Relay, and 12V supply GND together |

## Required Arduino Libraries
- `ESP32` Arduino Core (includes `WiFi`, `WebServer`, `ESPmDNS`, `mbedtls`)
- `DHT sensor library` by Adafruit (+ `Adafruit Unified Sensor`)
- `ArduinoJson` (v7+)

## Configuration Before Flashing
1. Set `WIFI_SSID` and `WIFI_PASS` in `ecobreeze_esp32s2.ino`.
2. Set `DEVICE_AUTH_SECRET` to match `ECOBREEZE_DEVICE_AUTH_SECRET` (or `ECOBREEZE_DEVICE_SECRETS[DEVICE_ID]`) configured in `.env.local` on the ECOBREEZE dashboard server, or enter that secret directly when connecting in the dashboard's Wi-Fi Connection Manager.
3. For Cloud deployments (Vercel), bridge the device outbound via MQTT over TLS (`mqtts://...`) to your persistent IoT worker exposing `ECOBREEZE_MQTT_BRIDGE_URL` (see `docs/ECOBREEZE_PROTOCOL.md`).
