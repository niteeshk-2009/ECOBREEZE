import {
  ECOBREEZE_PROTOCOL_NAME,
  ECOBREEZE_PROTOCOL_VERSION,
  SUPPORTED_PROTOCOL_VERSIONS,
  type CommandAckMessage,
  type EcoBreezeCapability,
  type EcoBreezeDeviceIdentity,
  type EcoBreezeMessageType,
  type ErrorReportMessage,
  type HardwareModel,
  type ProtocolEnvelope,
  type SupportedProtocolVersion,
  type TelemetryProtocolMessage,
} from "@/types/protocol";
import { validateThresholds } from "./control-logic";
import type { OperatingMode } from "@/types/system";

const VALID_MODELS = new Set<HardwareModel>([
  "ESP32-S2",
  "ESP32",
  "ESP32-S3",
  "ESP32-C3",
]);

const VALID_CAPABILITIES = new Set<EcoBreezeCapability>([
  "dht11_temperature",
  "dht11_humidity",
  "l298n_pwm",
  "relay_switch",
  "auto_hysteresis",
  "manual_override",
]);

const REQUIRED_CAPABILITIES: EcoBreezeCapability[] = [
  "dht11_temperature",
  "l298n_pwm",
  "auto_hysteresis",
];

const VALID_MESSAGE_TYPES = new Set<EcoBreezeMessageType>([
  "discovery",
  "identification",
  "authentication",
  "connection_establishment",
  "telemetry",
  "fan_power",
  "pwm_command",
  "mode_command",
  "threshold_update",
  "heartbeat",
  "command_ack",
  "error_report",
  "disconnect",
]);

const DEVICE_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{3,63}$/;

export interface ProtocolValidationResult<T> {
  valid: boolean;
  data?: T;
  reason?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isSupportedProtocolVersion(
  version: unknown
): version is SupportedProtocolVersion {
  return (
    typeof version === "string" &&
    (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(version)
  );
}

export function validateProtocolEnvelope(
  payload: unknown
): ProtocolValidationResult<ProtocolEnvelope> {
  if (!isRecord(payload)) {
    return { valid: false, reason: "Malformed protocol payload (expected JSON object)." };
  }

  if (payload.protocol !== ECOBREEZE_PROTOCOL_NAME) {
    return {
      valid: false,
      reason: `Rejected device: expected protocol "${ECOBREEZE_PROTOCOL_NAME}", received "${String(payload.protocol ?? "missing")}".`,
    };
  }

  if (!isSupportedProtocolVersion(payload.protocolVersion)) {
    return {
      valid: false,
      reason: `Unsupported ECOBREEZE protocol version "${String(payload.protocolVersion ?? "missing")}" (supported: ${SUPPORTED_PROTOCOL_VERSIONS.join(", ")}).`,
    };
  }

  if (
    typeof payload.type !== "string" ||
    !VALID_MESSAGE_TYPES.has(payload.type as EcoBreezeMessageType)
  ) {
    return {
      valid: false,
      reason: `Unknown ECOBREEZE message type "${String(payload.type ?? "missing")}".`,
    };
  }

  if (typeof payload.deviceId !== "string" || !DEVICE_ID_REGEX.test(payload.deviceId)) {
    return {
      valid: false,
      reason: "Invalid or missing ECOBREEZE deviceId.",
    };
  }

  const messageId =
    typeof payload.messageId === "string" && payload.messageId.trim().length > 0
      ? payload.messageId.trim()
      : `${payload.type}-${Date.now()}`;

  const timestamp =
    typeof payload.timestamp === "string" && !Number.isNaN(Date.parse(payload.timestamp))
      ? payload.timestamp
      : new Date().toISOString();

  return {
    valid: true,
    data: {
      protocol: ECOBREEZE_PROTOCOL_NAME,
      protocolVersion: payload.protocolVersion,
      type: payload.type as EcoBreezeMessageType,
      deviceId: payload.deviceId,
      messageId,
      timestamp,
    },
  };
}

function validateOperatingState(
  raw: unknown
): ProtocolValidationResult<EcoBreezeDeviceIdentity["operatingState"]> {
  if (!isRecord(raw)) {
    return { valid: false, reason: "Missing device operatingState block." };
  }

  const mode = raw.operatingMode;
  if (mode !== "AUTO" && mode !== "MANUAL") {
    return { valid: false, reason: "Invalid operatingMode (must be AUTO or MANUAL)." };
  }

  if (typeof raw.motorOn !== "boolean") {
    return { valid: false, reason: "Invalid motorOn boolean in operatingState." };
  }

  if (
    typeof raw.commandedPwmPercent !== "number" ||
    !Number.isFinite(raw.commandedPwmPercent) ||
    raw.commandedPwmPercent < 0 ||
    raw.commandedPwmPercent > 100
  ) {
    return { valid: false, reason: "Invalid commandedPwmPercent (expected 0-100)." };
  }

  if (
    typeof raw.activationTempC !== "number" ||
    typeof raw.deactivationTempC !== "number"
  ) {
    return { valid: false, reason: "Missing activation/deactivation thresholds." };
  }

  const thresholdCheck = validateThresholds({
    activationTempC: raw.activationTempC,
    deactivationTempC: raw.deactivationTempC,
  });

  if (!thresholdCheck.valid) {
    return { valid: false, reason: thresholdCheck.error ?? "Invalid thresholds." };
  }

  return {
    valid: true,
    data: {
      operatingMode: mode,
      motorOn: raw.motorOn,
      commandedPwmPercent: Math.round(raw.commandedPwmPercent),
      activationTempC: raw.activationTempC,
      deactivationTempC: raw.deactivationTempC,
    },
  };
}

export function validateDeviceIdentity(
  payload: unknown
): ProtocolValidationResult<EcoBreezeDeviceIdentity> {
  const env = validateProtocolEnvelope(payload);
  if (!env.valid || !env.data) {
    return { valid: false, reason: env.reason };
  }

  if (env.data.type !== "identification") {
    return {
      valid: false,
      reason: `Expected "identification" payload during handshake, received "${env.data.type}".`,
    };
  }

  const raw = payload as Record<string, unknown>;

  if (typeof raw.deviceName !== "string" || raw.deviceName.trim().length < 2) {
    return { valid: false, reason: "Missing or invalid ECOBREEZE deviceName." };
  }

  if (
    typeof raw.hardwareModel !== "string" ||
    !VALID_MODELS.has(raw.hardwareModel as HardwareModel)
  ) {
    return {
      valid: false,
      reason: `Unsupported hardwareModel "${String(raw.hardwareModel ?? "unknown")}".`,
    };
  }

  if (typeof raw.firmwareVersion !== "string" || raw.firmwareVersion.trim().length === 0) {
    return { valid: false, reason: "Missing firmwareVersion." };
  }

  if (typeof raw.authIdentity !== "string" || raw.authIdentity.trim().length < 3) {
    return { valid: false, reason: "Missing authIdentity declaration." };
  }

  if (!Array.isArray(raw.capabilities)) {
    return { valid: false, reason: "Missing ECOBREEZE capabilities list." };
  }

  const capabilities = raw.capabilities.filter(
    (cap): cap is EcoBreezeCapability =>
      typeof cap === "string" && VALID_CAPABILITIES.has(cap as EcoBreezeCapability)
  );

  for (const required of REQUIRED_CAPABILITIES) {
    if (!capabilities.includes(required)) {
      return {
        valid: false,
        reason: `Incompatible device: missing required ECOBREEZE capability "${required}".`,
      };
    }
  }

  const opState = validateOperatingState(raw.operatingState);
  if (!opState.valid || !opState.data) {
    return { valid: false, reason: opState.reason };
  }

  return {
    valid: true,
    data: {
      protocol: ECOBREEZE_PROTOCOL_NAME,
      protocolVersion: ECOBREEZE_PROTOCOL_VERSION,
      deviceId: env.data.deviceId,
      deviceName: raw.deviceName.trim(),
      hardwareModel: raw.hardwareModel as HardwareModel,
      firmwareVersion: raw.firmwareVersion.trim(),
      authIdentity: raw.authIdentity.trim(),
      capabilities,
      operatingState: opState.data,
    },
  };
}

export function validateTelemetryMessage(
  payload: unknown
): ProtocolValidationResult<TelemetryProtocolMessage> {
  const env = validateProtocolEnvelope(payload);
  if (!env.valid || !env.data) {
    return { valid: false, reason: env.reason };
  }

  if (env.data.type !== "telemetry") {
    return { valid: false, reason: `Expected telemetry message, received "${env.data.type}".` };
  }

  const raw = payload as Record<string, unknown>;
  const sensorValid = typeof raw.sensorValid === "boolean" ? raw.sensorValid : false;

  const temp =
    raw.temperatureC === null
      ? null
      : typeof raw.temperatureC === "number" && Number.isFinite(raw.temperatureC)
        ? raw.temperatureC
        : undefined;

  const humidity =
    raw.humidityPercent === null
      ? null
      : typeof raw.humidityPercent === "number" && Number.isFinite(raw.humidityPercent)
        ? raw.humidityPercent
        : undefined;

  if (temp === undefined || humidity === undefined) {
    return { valid: false, reason: "Invalid temperatureC or humidityPercent type." };
  }

  if (sensorValid && (temp === null || temp < -10 || temp > 80)) {
    return { valid: false, reason: "DHT11 temperature reading out of plausible bounds." };
  }

  if (sensorValid && (humidity === null || humidity < 0 || humidity > 100)) {
    return { valid: false, reason: "DHT11 humidity reading out of bounds (0-100%)." };
  }

  if (typeof raw.fanOn !== "boolean") {
    return { valid: false, reason: "Missing fanOn boolean." };
  }

  if (
    typeof raw.commandedPwmPercent !== "number" ||
    !Number.isFinite(raw.commandedPwmPercent) ||
    raw.commandedPwmPercent < 0 ||
    raw.commandedPwmPercent > 100
  ) {
    return { valid: false, reason: "Invalid commandedPwmPercent in telemetry." };
  }

  const mode = raw.operatingMode;
  if (mode !== "AUTO" && mode !== "MANUAL") {
    return { valid: false, reason: "Invalid operatingMode in telemetry." };
  }

  const activationTempC =
    typeof raw.activationTempC === "number" && Number.isFinite(raw.activationTempC)
      ? raw.activationTempC
      : 30;
  const deactivationTempC =
    typeof raw.deactivationTempC === "number" && Number.isFinite(raw.deactivationTempC)
      ? raw.deactivationTempC
      : 28;

  const uptimeSeconds =
    typeof raw.uptimeSeconds === "number" && raw.uptimeSeconds >= 0
      ? Math.round(raw.uptimeSeconds)
      : 0;

  const healthStatus =
    raw.healthStatus === "healthy" ||
    raw.healthStatus === "degraded" ||
    raw.healthStatus === "sensor_fault" ||
    raw.healthStatus === "error"
      ? raw.healthStatus
      : sensorValid
        ? "healthy"
        : "sensor_fault";

  return {
    valid: true,
    data: {
      ...env.data,
      type: "telemetry",
      temperatureC: sensorValid && temp !== null ? Number(temp.toFixed(1)) : null,
      humidityPercent:
        sensorValid && humidity !== null ? Number(humidity.toFixed(1)) : null,
      fanOn: raw.fanOn,
      commandedPwmPercent: Math.round(raw.commandedPwmPercent),
      operatingMode: mode as OperatingMode,
      activationTempC,
      deactivationTempC,
      uptimeSeconds,
      sensorValid,
      healthStatus,
    },
  };
}

export function validateCommandAckMessage(
  payload: unknown
): ProtocolValidationResult<CommandAckMessage> {
  const env = validateProtocolEnvelope(payload);
  if (!env.valid || !env.data) {
    return { valid: false, reason: env.reason };
  }
  if (env.data.type !== "command_ack") {
    return { valid: false, reason: "Expected command_ack message." };
  }
  const raw = payload as Record<string, unknown>;
  if (typeof raw.commandId !== "string" || raw.commandId.trim().length === 0) {
    return { valid: false, reason: "Missing commandId in command_ack." };
  }
  if (typeof raw.accepted !== "boolean") {
    return { valid: false, reason: "Missing accepted boolean in command_ack." };
  }
  const opState = validateOperatingState(raw.operatingState);
  if (!opState.valid || !opState.data) {
    return { valid: false, reason: opState.reason };
  }
  return {
    valid: true,
    data: {
      ...env.data,
      type: "command_ack",
      commandId: raw.commandId.trim(),
      accepted: raw.accepted,
      error: typeof raw.error === "string" ? raw.error : null,
      operatingState: opState.data,
    },
  };
}

export function validateErrorReportMessage(
  payload: unknown
): ProtocolValidationResult<ErrorReportMessage> {
  const env = validateProtocolEnvelope(payload);
  if (!env.valid || !env.data) {
    return { valid: false, reason: env.reason };
  }
  if (env.data.type !== "error_report") {
    return { valid: false, reason: "Expected error_report message." };
  }
  const raw = payload as Record<string, unknown>;
  if (typeof raw.code !== "string" || typeof raw.message !== "string") {
    return { valid: false, reason: "Missing error code or message." };
  }
  return {
    valid: true,
    data: {
      ...env.data,
      type: "error_report",
      code: raw.code,
      severity: raw.severity === "critical" ? "critical" : "warning",
      message: raw.message,
    },
  };
}
