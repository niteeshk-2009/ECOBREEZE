export type SensorAvailability = "simulated" | "unavailable" | "disconnected";

export type LiquidDetectionState = "detected" | "not_detected" | "unavailable";

export type TemperatureStatus = "NORMAL" | "WARNING" | "HIGH" | "UNAVAILABLE";

export type HumidityStatus = "NORMAL" | "ELEVATED" | "LOW" | "UNAVAILABLE";

export type TemperatureTrend = "rising" | "falling" | "steady";

export interface SensorAvailabilityMap {
  dht11: SensorAvailability;
  opticalLiquidSensor: SensorAvailability;
  motorDriver: SensorAvailability;
}

/**
 * Unified telemetry snapshot interface prepared for future ESP32-S2 integration.
 * Hardware mapping:
 * - temperatureC, humidityPercent: DHT11 sensor
 * - liquidDetected: Optical Liquid Level Sensor (binary detection only)
 * - motorOn, commandedPwmPercent: Commanded output via L298N Motor Driver to 12V DC Gear Motor
 */
export interface TelemetryReading {
  temperatureC: number | null;
  humidityPercent: number | null;
  liquidDetected: boolean | null;
  liquidState: LiquidDetectionState;
  motorOn: boolean;
  commandedPwmPercent: number;
  operatingMode: "AUTO" | "MANUAL";
  availability: SensorAvailabilityMap;
  timestamp: string;
}

export interface HistoryPoint {
  timestamp: string;
  label: string;
  temperatureC: number;
  humidityPercent: number;
  motorOn: boolean;
  commandedPwmPercent: number;
}

export type TimeRangeOption = "1h" | "6h" | "24h";
