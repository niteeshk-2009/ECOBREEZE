import type { TelemetryReading } from "./sensor";

export type OperatingMode = "AUTO" | "MANUAL";

export type DataSourceMode = "demo" | "hardware";

export type ConnectionStatus =
  | "simulated"
  | "disconnected"
  | "discovering"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

export type SystemCondition = "normal" | "warning" | "critical" | "disconnected";

export type AutoControlPhase =
  | "cooling_active"
  | "hysteresis_hold"
  | "standby"
  | "manual_override"
  | "unavailable";

export interface ThresholdConfig {
  activationTempC: number;
  deactivationTempC: number;
}

export interface SystemConfig {
  thresholds: ThresholdConfig;
  defaultOperatingMode: OperatingMode;
  temperatureUnit: "C";
  demoSimulationEnabled: boolean;
}

export type SystemEventType =
  | "threshold_crossed"
  | "threshold_cleared"
  | "motor_on"
  | "motor_off"
  | "mode_changed"
  | "pwm_changed"
  | "sensor_unavailable"
  | "config_updated"
  | "hardware_connected"
  | "hardware_disconnected"
  | "comm_error";

export type EventSeverity = "info" | "normal" | "warning" | "critical";

export interface SystemEvent {
  id: string;
  type: SystemEventType;
  severity: EventSeverity;
  message: string;
  detail?: string;
  timestamp: string;
}

export interface ManualControlState {
  motorOn: boolean;
  pwmPercent: number;
}

export interface HardwareProviderStatus {
  mode: DataSourceMode;
  connectionStatus: ConnectionStatus;
  controllerName: string;
  statusLabel: string;
}

export interface TelemetryProvider {
  readonly id: string;
  readonly status: HardwareProviderStatus;
  getLatestReading(): TelemetryReading;
}
