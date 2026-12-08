import type {
  HumidityStatus,
  SensorAvailabilityMap,
  TemperatureStatus,
  TemperatureTrend,
} from "@/types/sensor";
import type {
  AutoControlPhase,
  DataSourceMode,
  OperatingMode,
  SystemCondition,
  ThresholdConfig,
} from "@/types/system";

export const DEFAULT_THRESHOLDS: ThresholdConfig = {
  activationTempC: 30,
  deactivationTempC: 28,
};

export const MIN_THRESHOLD_C = 15;
export const MAX_THRESHOLD_C = 50;

export interface ThresholdValidationResult {
  valid: boolean;
  error?: string;
}

export function validateThresholds(
  thresholds: ThresholdConfig
): ThresholdValidationResult {
  const { activationTempC, deactivationTempC } = thresholds;

  if (Number.isNaN(activationTempC) || Number.isNaN(deactivationTempC)) {
    return { valid: false, error: "Thresholds must be valid numbers." };
  }

  if (
    activationTempC < MIN_THRESHOLD_C ||
    activationTempC > MAX_THRESHOLD_C ||
    deactivationTempC < MIN_THRESHOLD_C ||
    deactivationTempC > MAX_THRESHOLD_C
  ) {
    return {
      valid: false,
      error: `Thresholds must be between ${MIN_THRESHOLD_C}°C and ${MAX_THRESHOLD_C}°C.`,
    };
  }

  if (deactivationTempC >= activationTempC) {
    return {
      valid: false,
      error:
        "Deactivation threshold must be strictly lower than the activation threshold.",
    };
  }

  if (activationTempC - deactivationTempC < 0.5) {
    return {
      valid: false,
      error:
        "Maintain at least a 0.5°C hysteresis band between activation and deactivation thresholds.",
    };
  }

  return { valid: true };
}

/**
 * Evaluates next motor ON/OFF state in AUTO mode using hysteresis:
 * - temperature >= activationTempC -> ON
 * - temperature <= deactivationTempC -> OFF
 * - between thresholds -> maintain previousMotorOn
 */
export function evaluateHysteresisMotorState(
  temperatureC: number | null,
  previousMotorOn: boolean,
  thresholds: ThresholdConfig
): boolean {
  if (temperatureC === null) {
    return false;
  }
  if (temperatureC >= thresholds.activationTempC) {
    return true;
  }
  if (temperatureC <= thresholds.deactivationTempC) {
    return false;
  }
  return previousMotorOn;
}

/**
 * Computes commanded PWM duty cycle (%) for AUTO mode.
 * Note: Represents the commanded L298N PWM signal, not measured RPM.
 */
export function computeAutoCommandedPwm(
  temperatureC: number | null,
  motorOn: boolean,
  thresholds: ThresholdConfig
): number {
  if (!motorOn || temperatureC === null) {
    return 0;
  }

  if (temperatureC < thresholds.activationTempC) {
    // Cooling down inside the hysteresis hold band
    return 55;
  }

  const excess = temperatureC - thresholds.activationTempC;
  const scaled = Math.round(65 + Math.min(35, (excess / 6) * 35));
  return Math.max(45, Math.min(100, scaled));
}

export function classifyTemperatureStatus(
  temperatureC: number | null,
  thresholds: ThresholdConfig
): TemperatureStatus {
  if (temperatureC === null) {
    return "UNAVAILABLE";
  }
  if (temperatureC >= thresholds.activationTempC) {
    return "HIGH";
  }
  const warningFloor = Math.max(
    thresholds.deactivationTempC,
    thresholds.activationTempC - 2
  );
  if (temperatureC >= warningFloor) {
    return "WARNING";
  }
  return "NORMAL";
}

export function classifyHumidityStatus(
  humidityPercent: number | null
): HumidityStatus {
  if (humidityPercent === null) {
    return "UNAVAILABLE";
  }
  if (humidityPercent >= 70) {
    return "ELEVATED";
  }
  if (humidityPercent <= 30) {
    return "LOW";
  }
  return "NORMAL";
}

export function determineTemperatureTrend(
  currentTempC: number | null,
  previousTempC: number | null
): TemperatureTrend {
  if (currentTempC === null || previousTempC === null) {
    return "steady";
  }
  const delta = currentTempC - previousTempC;
  if (delta >= 0.08) return "rising";
  if (delta <= -0.08) return "falling";
  return "steady";
}

export function determineAutoControlPhase(
  operatingMode: OperatingMode,
  temperatureC: number | null,
  motorOn: boolean,
  thresholds: ThresholdConfig
): AutoControlPhase {
  if (operatingMode === "MANUAL") {
    return "manual_override";
  }
  if (temperatureC === null) {
    return "unavailable";
  }
  if (temperatureC >= thresholds.activationTempC) {
    return "cooling_active";
  }
  if (
    temperatureC > thresholds.deactivationTempC &&
    temperatureC < thresholds.activationTempC &&
    motorOn
  ) {
    return "hysteresis_hold";
  }
  return "standby";
}

export function determineSystemCondition(params: {
  dataSourceMode: DataSourceMode;
  temperatureStatus: TemperatureStatus;
  availability: SensorAvailabilityMap;
  liquidDetected: boolean | null;
}): SystemCondition {
  if (params.dataSourceMode === "hardware") {
    return "disconnected";
  }

  if (
    params.availability.dht11 === "unavailable" ||
    params.availability.opticalLiquidSensor === "unavailable"
  ) {
    return "critical";
  }

  if (params.temperatureStatus === "HIGH") {
    return "warning";
  }

  if (
    params.temperatureStatus === "WARNING" ||
    params.liquidDetected === true
  ) {
    return "warning";
  }

  return "normal";
}

export interface HardwareInventoryItem {
  id: string;
  name: string;
  role: string;
  telemetryScope: string;
}

/**
 * Authoritative list of project hardware components.
 * Telemetry and UI controls are strictly scoped to what these components support.
 */
export const VERIFIED_HARDWARE_INVENTORY: HardwareInventoryItem[] = [
  {
    id: "esp32-s2",
    name: "ESP32-S2 Development Board",
    role: "Main microcontroller & future telemetry host",
    telemetryScope: "Controller connection status (currently Disconnected)",
  },
  {
    id: "dht11",
    name: "DHT11 Temperature & Humidity Sensor",
    role: "Ambient thermal and relative humidity sensing",
    telemetryScope: "Temperature (°C), Humidity (%), Sensor availability",
  },
  {
    id: "optical-liquid",
    name: "Optical Liquid Level Sensor",
    role: "Point liquid presence detection",
    telemetryScope: "Binary detection state (Liquid Detected / Not Detected)",
  },
  {
    id: "dc-motor",
    name: "12V DC Gear Motor",
    role: "Primary cooling fan actuator",
    telemetryScope: "Commanded ON/OFF state (no RPM sensor present)",
  },
  {
    id: "l298n",
    name: "L298N Motor Driver",
    role: "PWM & direction drive stage for 12V DC motor",
    telemetryScope: "Commanded PWM duty cycle (0–100%)",
  },
  {
    id: "relay",
    name: "Relay Module",
    role: "Available switching component (wiring TBD in hardware phase)",
    telemetryScope: "Listed component only; state not assumed without wiring",
  },
  {
    id: "breadboard",
    name: "Breadboard",
    role: "Prototyping interconnect platform",
    telemetryScope: "Passive prototyping hardware",
  },
  {
    id: "mini-solar",
    name: "Mini Solar Panel",
    role: "Available power component (no V/I telemetry hardware)",
    telemetryScope: "Listed component only; no voltage/current telemetry",
  },
  {
    id: "jumper-wires",
    name: "Jumper Wires (M-M, F-F, M-F)",
    role: "Signal and power routing interconnects",
    telemetryScope: "Passive wiring",
  },
  {
    id: "multimeter",
    name: "Multimeter",
    role: "Manual bench electrical testing",
    telemetryScope: "Manual diagnostics only; not dashboard telemetry",
  },
];
