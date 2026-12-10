import type { OperatingMode, SystemEvent } from "./system";
import type { FanOperationCycle } from "./history";
import type { HistoryPoint, TelemetryReading } from "./sensor";

export const ECOBREEZE_PROTOCOL_NAME = "ECOBREEZE" as const;
export const ECOBREEZE_PROTOCOL_VERSION = "1.0" as const;
export const SUPPORTED_PROTOCOL_VERSIONS = ["1.0"] as const;

export const ECOBREEZE_MDNS_SERVICE = "_ecobreeze._tcp.local" as const;

export type SupportedProtocolVersion =
  (typeof SUPPORTED_PROTOCOL_VERSIONS)[number];

export type HardwareModel = "ESP32-S2" | "ESP32" | "ESP32-S3" | "ESP32-C3";

export type EcoBreezeCapability =
  | "dht11_temperature"
  | "dht11_humidity"
  | "l298n_pwm"
  | "relay_switch"
  | "auto_hysteresis"
  | "manual_override";

export type TransportKind = "local_wifi_http" | "cloud_mqtt_tls";

export type HardwareConnectionState =
  | "disconnected"
  | "discovering"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

export type DeviceHealthStatus =
  | "healthy"
  | "degraded"
  | "sensor_fault"
  | "error";

export interface DeviceOperatingStateSnapshot {
  operatingMode: OperatingMode;
  motorOn: boolean;
  commandedPwmPercent: number;
  activationTempC: number;
  deactivationTempC: number;
}

export interface EcoBreezeDeviceIdentity {
  protocol: typeof ECOBREEZE_PROTOCOL_NAME;
  protocolVersion: SupportedProtocolVersion;
  deviceId: string;
  deviceName: string;
  hardwareModel: HardwareModel;
  firmwareVersion: string;
  authIdentity: string;
  capabilities: EcoBreezeCapability[];
  operatingState: DeviceOperatingStateSnapshot;
}

export interface VerifiedEcoBreezeDevice extends EcoBreezeDeviceIdentity {
  transport: TransportKind;
  address?: string;
  port?: number;
  mqttTopicPrefix?: string;
  rssiDbm?: number | null;
  discoveredAt: string;
  lastVerifiedAt: string;
  verifiedBy: "mdns" | "manual_address" | "mqtt_broker";
}

export interface DiscoveryRejectionNotice {
  address: string;
  reason: string;
  timestamp: string;
}

export interface ProtocolEnvelope {
  protocol: typeof ECOBREEZE_PROTOCOL_NAME;
  protocolVersion: string;
  type: EcoBreezeMessageType;
  deviceId: string;
  messageId: string;
  timestamp: string;
}

export type EcoBreezeMessageType =
  | "discovery"
  | "identification"
  | "authentication"
  | "connection_establishment"
  | "telemetry"
  | "fan_power"
  | "pwm_command"
  | "mode_command"
  | "threshold_update"
  | "heartbeat"
  | "command_ack"
  | "error_report"
  | "disconnect";

export interface DiscoveryMessage extends ProtocolEnvelope {
  type: "discovery";
  service: string;
  port: number;
  transport: TransportKind;
}

export interface IdentificationMessage
  extends ProtocolEnvelope,
    Omit<EcoBreezeDeviceIdentity, "protocol" | "protocolVersion" | "deviceId"> {
  type: "identification";
}

export interface AuthenticationMessage extends ProtocolEnvelope {
  type: "authentication";
  nonce: string;
  signature: string;
}

export interface ConnectionEstablishmentMessage extends ProtocolEnvelope {
  type: "connection_establishment";
  sessionToken: string;
  leaseTtlMs: number;
  transport: TransportKind;
}

export interface TelemetryProtocolMessage extends ProtocolEnvelope {
  type: "telemetry";
  temperatureC: number | null;
  humidityPercent: number | null;
  fanOn: boolean;
  commandedPwmPercent: number;
  operatingMode: OperatingMode;
  activationTempC: number;
  deactivationTempC: number;
  uptimeSeconds: number;
  sensorValid: boolean;
  healthStatus: DeviceHealthStatus;
}

export interface FanPowerCommandMessage extends ProtocolEnvelope {
  type: "fan_power";
  commandId: string;
  motorOn: boolean;
}

export interface PwmCommandMessage extends ProtocolEnvelope {
  type: "pwm_command";
  commandId: string;
  commandedPwmPercent: number;
}

export interface ModeCommandMessage extends ProtocolEnvelope {
  type: "mode_command";
  commandId: string;
  operatingMode: OperatingMode;
}

export interface ThresholdUpdateCommandMessage extends ProtocolEnvelope {
  type: "threshold_update";
  commandId: string;
  activationTempC: number;
  deactivationTempC: number;
}

export interface HeartbeatMessage extends ProtocolEnvelope {
  type: "heartbeat";
  uptimeSeconds: number;
  wifiRssiDbm?: number | null;
}

export interface CommandAckMessage extends ProtocolEnvelope {
  type: "command_ack";
  commandId: string;
  accepted: boolean;
  error: string | null;
  operatingState: DeviceOperatingStateSnapshot;
}

export interface ErrorReportMessage extends ProtocolEnvelope {
  type: "error_report";
  code: string;
  severity: "warning" | "critical";
  message: string;
}

export interface DisconnectMessage extends ProtocolEnvelope {
  type: "disconnect";
  reason: string;
}

export type EcoBreezeCommandMessage =
  | FanPowerCommandMessage
  | PwmCommandMessage
  | ModeCommandMessage
  | ThresholdUpdateCommandMessage;

export type EcoBreezeCommandInput =
  | { type: "fan_power"; motorOn: boolean }
  | { type: "pwm_command"; commandedPwmPercent: number }
  | { type: "mode_command"; operatingMode: OperatingMode }
  | {
      type: "threshold_update";
      activationTempC: number;
      deactivationTempC: number;
    };

export type EcoBreezeProtocolMessage =
  | DiscoveryMessage
  | IdentificationMessage
  | AuthenticationMessage
  | ConnectionEstablishmentMessage
  | TelemetryProtocolMessage
  | FanPowerCommandMessage
  | PwmCommandMessage
  | ModeCommandMessage
  | ThresholdUpdateCommandMessage
  | HeartbeatMessage
  | CommandAckMessage
  | ErrorReportMessage
  | DisconnectMessage;

export interface HardwareLockSummary {
  locked: boolean;
  deviceId: string | null;
  ownerSessionMasked: string | null;
  ownedByCurrentSession: boolean;
  acquiredAt: string | null;
  expiresAt: string | null;
}

export interface HardwareBackendSnapshot {
  connectionState: HardwareConnectionState;
  transport: TransportKind | null;
  connectedDevice: VerifiedEcoBreezeDevice | null;
  verifiedDevices: VerifiedEcoBreezeDevice[];
  rejectedNotices: DiscoveryRejectionNotice[];
  lock: HardwareLockSummary;
  latestTelemetry: TelemetryReading | null;
  telemetryStale: boolean;
  deviceHealth: DeviceHealthStatus | null;
  uptimeSeconds: number | null;
  lastCommunicationAt: string | null;
  errorMessage: string | null;
  history: HistoryPoint[];
  events: SystemEvent[];
  fanCycles: FanOperationCycle[];
  cloudMqttConfigured: boolean;
}
