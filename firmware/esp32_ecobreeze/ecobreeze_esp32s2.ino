/**
 * ECOBREEZE Official Reference Firmware (Protocol v1.0)
 * Target MCU: ESP32-S2 Development Board (Wi-Fi ONLY — Bluetooth disabled)
 *
 * Hardware Mapping:
 *   - DHT11 Temperature & Humidity Sensor : GPIO 4
 *   - L298N Motor Driver ENA (PWM)      : GPIO 5 (LEDC channel)
 *   - L298N Motor Driver IN1            : GPIO 6
 *   - L298N Motor Driver IN2            : GPIO 7
 *   - Relay Module Control              : GPIO 8
 *
 * Control Authority:
 *   - ESP32-S2 executes deterministic local hysteresis in AUTO mode and safety
 *     fallback if Wi-Fi/dashboard supervision times out while in MANUAL mode.
 *   - PWM represents commanded L298N duty cycle (0-100%), not measured RPM.
 */

#include <WiFi.h>
#include <WebServer.h>
#include <ESPmDNS.h>
#include <WiFiClientSecure.h>
#include <DHT.h>
#include <ArduinoJson.h>
#include <mbedtls/md.h>

// ---------------- USER PROVISIONING ----------------
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";

const char* DEVICE_ID = "esp32s2-ecobreeze-01";
const char* DEVICE_NAME = "ECOBREEZE Unit 01";
const char* HARDWARE_MODEL = "ESP32-S2";
const char* FIRMWARE_VERSION = "1.0.0";
// Must match ECOBREEZE_DEVICE_AUTH_SECRET or ECOBREEZE_DEVICE_SECRETS[DEVICE_ID]
const char* DEVICE_AUTH_SECRET = "replace-with-provisioned-secret";

// ---------------- HARDWARE PINS ----------------
#define DHT_PIN 4
#define DHT_TYPE DHT11
#define L298N_ENA_PIN 5
#define L298N_IN1_PIN 6
#define L298N_IN2_PIN 7
#define RELAY_PIN 8

#define PWM_FREQ_HZ 20000
#define PWM_RESOLUTION_BITS 8

DHT dht(DHT_PIN, DHT_TYPE);
WebServer server(8080);

// ---------------- STATE ----------------
enum OperatingMode { MODE_AUTO, MODE_MANUAL };

OperatingMode operatingMode = MODE_AUTO;
bool fanOn = false;
int commandedPwmPercent = 0;
float activationTempC = 30.0f;
float deactivationTempC = 28.0f;

float lastTempC = NAN;
float lastHumidity = NAN;
bool sensorValid = false;

String activeSessionToken = "";
unsigned long lastDashboardCommMs = 0;
unsigned long lastSensorReadMs = 0;

// Safety fallback: if Wi-Fi/session drops for > 60s in MANUAL mode, revert to AUTO
const unsigned long MANUAL_WATCHDOG_MS = 60000UL;

String computeHmacSha256(const String& message, const char* secret) {
  byte hmacResult[32];
  mbedtls_md_context_t ctx;
  mbedtls_md_init(&ctx);
  mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
  mbedtls_md_hmac_starts(&ctx, reinterpret_cast<const unsigned char*>(secret), strlen(secret));
  mbedtls_md_hmac_update(&ctx, reinterpret_cast<const unsigned char*>(message.c_str()), message.length());
  mbedtls_md_hmac_finish(&ctx, hmacResult);
  mbedtls_md_free(&ctx);

  char hexOut[65];
  for (int i = 0; i < 32; i++) {
    sprintf(&hexOut[i * 2], "%02x", hmacResult[i]);
  }
  hexOut[64] = '\0';
  return String(hexOut);
}

void applyMotorOutputs() {
  if (!fanOn || commandedPwmPercent <= 0) {
    digitalWrite(RELAY_PIN, LOW);
    digitalWrite(L298N_IN1_PIN, LOW);
    digitalWrite(L298N_IN2_PIN, LOW);
    ledcWrite(L298N_ENA_PIN, 0);
    return;
  }

  digitalWrite(RELAY_PIN, HIGH);
  digitalWrite(L298N_IN1_PIN, HIGH);
  digitalWrite(L298N_IN2_PIN, LOW);
  int duty = map(constrain(commandedPwmPercent, 0, 100), 0, 100, 0, 255);
  ledcWrite(L298N_ENA_PIN, duty);
}

int computeAutoPwm(float tempC) {
  if (!fanOn || isnan(tempC)) return 0;
  if (tempC < activationTempC) return 55;
  float excess = tempC - activationTempC;
  int scaled = static_cast<int>(roundf(65.0f + min(35.0f, (excess / 6.0f) * 35.0f)));
  return constrain(scaled, 45, 100);
}

void evaluateControlLoop() {
  unsigned long now = millis();
  if (now - lastSensorReadMs < 2000UL) return;
  lastSensorReadMs = now;

  float t = dht.readTemperature();
  float h = dht.readHumidity();

  if (isnan(t) || isnan(h) || t < -10.0f || t > 80.0f || h < 0.0f || h > 100.0f) {
    sensorValid = false;
    lastTempC = NAN;
    lastHumidity = NAN;
    if (operatingMode == MODE_AUTO) {
      fanOn = false;
      commandedPwmPercent = 0;
      applyMotorOutputs();
    }
    return;
  }

  sensorValid = true;
  lastTempC = roundf(t * 10.0f) / 10.0f;
  lastHumidity = roundf(h * 10.0f) / 10.0f;

  // Safety fallback if supervising dashboard drops while in MANUAL
  if (operatingMode == MODE_MANUAL &&
      activeSessionToken.length() > 0 &&
      (now - lastDashboardCommMs > MANUAL_WATCHDOG_MS)) {
    operatingMode = MODE_AUTO;
    activeSessionToken = "";
  }

  if (operatingMode == MODE_AUTO) {
    if (lastTempC >= activationTempC) {
      fanOn = true;
    } else if (lastTempC <= deactivationTempC) {
      fanOn = false;
    }
    commandedPwmPercent = computeAutoPwm(lastTempC);
    applyMotorOutputs();
  }
}

void populateOperatingState(JsonObject stateObj) {
  stateObj["operatingMode"] = (operatingMode == MODE_AUTO) ? "AUTO" : "MANUAL";
  stateObj["motorOn"] = fanOn;
  stateObj["commandedPwmPercent"] = commandedPwmPercent;
  stateObj["activationTempC"] = activationTempC;
  stateObj["deactivationTempC"] = deactivationTempC;
}

void handleIdentity() {
  JsonDocument doc;
  doc["protocol"] = "ECOBREEZE";
  doc["protocolVersion"] = "1.0";
  doc["type"] = "identification";
  doc["deviceId"] = DEVICE_ID;
  doc["messageId"] = "id-" + String(millis());
  doc["timestamp"] = "2026-12-10T00:00:00.000Z";
  doc["deviceName"] = DEVICE_NAME;
  doc["hardwareModel"] = HARDWARE_MODEL;
  doc["firmwareVersion"] = FIRMWARE_VERSION;
  doc["authIdentity"] = "ecobreeze-hmac-sha256";
  doc["rssiDbm"] = WiFi.RSSI();

  JsonArray caps = doc["capabilities"].to<JsonArray>();
  caps.add("dht11_temperature");
  caps.add("dht11_humidity");
  caps.add("l298n_pwm");
  caps.add("relay_switch");
  caps.add("auto_hysteresis");
  caps.add("manual_override");

  populateOperatingState(doc["operatingState"].to<JsonObject>());

  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void handleAuth() {
  JsonDocument req;
  if (deserializeJson(req, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\"error\":\"invalid_json\"}");
    return;
  }

  String nonce = req["nonce"] | "";
  String ts = req["timestamp"] | "";
  if (nonce.length() < 8) {
    server.send(400, "application/json", "{\"error\":\"missing_nonce\"}");
    return;
  }

  String canonical = String("ECOBREEZE|1.0|") + DEVICE_ID + "|" + nonce + "|" + ts;
  String sig = computeHmacSha256(canonical, DEVICE_AUTH_SECRET);

  JsonDocument res;
  res["protocol"] = "ECOBREEZE";
  res["protocolVersion"] = "1.0";
  res["type"] = "authentication";
  res["deviceId"] = DEVICE_ID;
  res["messageId"] = "auth-" + String(millis());
  res["timestamp"] = ts;
  res["nonce"] = nonce;
  res["signature"] = sig;

  String out;
  serializeJson(res, out);
  server.send(200, "application/json", out);
}

void handleConnect() {
  JsonDocument req;
  if (deserializeJson(req, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\"error\":\"invalid_json\"}");
    return;
  }
  activeSessionToken = req["sessionToken"] | "";
  lastDashboardCommMs = millis();
  server.send(200, "application/json", "{\"connected\":true}");
}

void handleDisconnect() {
  activeSessionToken = "";
  server.send(200, "application/json", "{\"disconnected\":true}");
}

void handleTelemetry() {
  lastDashboardCommMs = millis();
  JsonDocument doc;
  doc["protocol"] = "ECOBREEZE";
  doc["protocolVersion"] = "1.0";
  doc["type"] = "telemetry";
  doc["deviceId"] = DEVICE_ID;
  doc["messageId"] = "tel-" + String(millis());
  doc["timestamp"] = "";

  if (sensorValid && !isnan(lastTempC) && !isnan(lastHumidity)) {
    doc["temperatureC"] = lastTempC;
    doc["humidityPercent"] = lastHumidity;
    doc["healthStatus"] = "healthy";
  } else {
    doc["temperatureC"] = nullptr;
    doc["humidityPercent"] = nullptr;
    doc["healthStatus"] = "sensor_fault";
  }

  doc["fanOn"] = fanOn;
  doc["commandedPwmPercent"] = commandedPwmPercent;
  doc["operatingMode"] = (operatingMode == MODE_AUTO) ? "AUTO" : "MANUAL";
  doc["activationTempC"] = activationTempC;
  doc["deactivationTempC"] = deactivationTempC;
  doc["uptimeSeconds"] = millis() / 1000UL;
  doc["sensorValid"] = sensorValid;

  String out;
  serializeJson(doc, out);
  server.send(200, "application/json", out);
}

void handleCommand() {
  String incomingSession = server.header("X-EcoBreeze-Session");
  if (activeSessionToken.length() > 0 && incomingSession != activeSessionToken) {
    server.send(403, "application/json", "{\"error\":\"session_mismatch\"}");
    return;
  }

  lastDashboardCommMs = millis();
  JsonDocument req;
  if (deserializeJson(req, server.arg("plain")) != DeserializationError::Ok) {
    server.send(400, "application/json", "{\"error\":\"invalid_json\"}");
    return;
  }

  String cmdType = req["type"] | "";
  String cmdId = req["commandId"] | "";
  bool accepted = true;
  const char* errorMsg = nullptr;

  if (cmdType == "mode_command") {
    String mode = req["operatingMode"] | "";
    if (mode == "AUTO") {
      operatingMode = MODE_AUTO;
      if (sensorValid) {
        if (lastTempC >= activationTempC) fanOn = true;
        else if (lastTempC <= deactivationTempC) fanOn = false;
        commandedPwmPercent = computeAutoPwm(lastTempC);
      }
    } else if (mode == "MANUAL") {
      operatingMode = MODE_MANUAL;
    } else {
      accepted = false;
      errorMsg = "Invalid operatingMode";
    }
  } else if (cmdType == "fan_power") {
    if (operatingMode != MODE_MANUAL) {
      accepted = false;
      errorMsg = "fan_power requires MANUAL mode";
    } else {
      fanOn = req["motorOn"] | false;
      if (fanOn && commandedPwmPercent == 0) commandedPwmPercent = 65;
      if (!fanOn) commandedPwmPercent = 0;
    }
  } else if (cmdType == "pwm_command") {
    if (operatingMode != MODE_MANUAL) {
      accepted = false;
      errorMsg = "pwm_command requires MANUAL mode";
    } else {
      int pwm = req["commandedPwmPercent"] | 0;
      commandedPwmPercent = constrain(pwm, 0, 100);
    }
  } else if (cmdType == "threshold_update") {
    float act = req["activationTempC"] | activationTempC;
    float deact = req["deactivationTempC"] | deactivationTempC;
    if (deact >= act || act - deact < 0.5f || act > 50.0f || deact < 15.0f) {
      accepted = false;
      errorMsg = "Invalid hysteresis threshold bounds";
    } else {
      activationTempC = act;
      deactivationTempC = deact;
    }
  } else {
    accepted = false;
    errorMsg = "Unsupported command type";
  }

  if (accepted) {
    applyMotorOutputs();
  }

  JsonDocument ack;
  ack["protocol"] = "ECOBREEZE";
  ack["protocolVersion"] = "1.0";
  ack["type"] = "command_ack";
  ack["deviceId"] = DEVICE_ID;
  ack["messageId"] = "ack-" + cmdId;
  ack["commandId"] = cmdId;
  ack["timestamp"] = req["timestamp"] | "";
  ack["accepted"] = accepted;
  if (errorMsg) ack["error"] = errorMsg;
  else ack["error"] = nullptr;

  populateOperatingState(ack["operatingState"].to<JsonObject>());

  String out;
  serializeJson(ack, out);
  server.send(200, "application/json", out);
}

void setup() {
  Serial.begin(115200);
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(L298N_IN1_PIN, OUTPUT);
  pinMode(L298N_IN2_PIN, OUTPUT);
  ledcAttach(L298N_ENA_PIN, PWM_FREQ_HZ, PWM_RESOLUTION_BITS);
  applyMotorOutputs();

  dht.begin();

  // Wi-Fi Station Mode ONLY (no Bluetooth stack initialized)
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    evaluateControlLoop();
  }

  if (MDNS.begin(DEVICE_ID)) {
    MDNS.addService("ecobreeze", "tcp", 8080);
    MDNS.addServiceTxt("ecobreeze", "tcp", "protocol", "ECOBREEZE");
    MDNS.addServiceTxt("ecobreeze", "tcp", "version", "1.0");
    MDNS.addServiceTxt("ecobreeze", "tcp", "id", DEVICE_ID);
    MDNS.addServiceTxt("ecobreeze", "tcp", "model", HARDWARE_MODEL);
    MDNS.addServiceTxt("ecobreeze", "tcp", "fw", FIRMWARE_VERSION);
  }

  const char* headerKeys[] = {"X-EcoBreeze-Session"};
  server.collectHeaders(headerKeys, 1);

  server.on("/api/ecobreeze/v1/identity", HTTP_GET, handleIdentity);
  server.on("/api/ecobreeze/v1/auth", HTTP_POST, handleAuth);
  server.on("/api/ecobreeze/v1/connect", HTTP_POST, handleConnect);
  server.on("/api/ecobreeze/v1/disconnect", HTTP_POST, handleDisconnect);
  server.on("/api/ecobreeze/v1/telemetry", HTTP_GET, handleTelemetry);
  server.on("/api/ecobreeze/v1/command", HTTP_POST, handleCommand);
  server.begin();
}

void loop() {
  server.handleClient();
  evaluateControlLoop();
}
