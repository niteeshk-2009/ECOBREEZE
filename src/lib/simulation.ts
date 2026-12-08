import {
  computeAutoCommandedPwm,
  evaluateHysteresisMotorState,
} from "@/lib/control-logic";
import { formatShortTime } from "@/lib/utils";
import type {
  HistoryPoint,
  SensorAvailability,
  TelemetryReading,
} from "@/types/sensor";
import type {
  ManualControlState,
  OperatingMode,
  SystemEvent,
  ThresholdConfig,
} from "@/types/system";

export interface SimulationState {
  step: number;
  temperatureC: number;
  previousTemperatureC: number;
  humidityPercent: number;
  previousHumidityPercent: number;
  dht11Availability: SensorAvailability;
  motorOn: boolean;
  commandedPwmPercent: number;
  history: HistoryPoint[];
  events: SystemEvent[];
  lastUpdated: string;
}

const BASE_TEMP_C = 27.6;
const BASE_HUMIDITY_PERCENT = 54.0;

/**
 * Predictable, smooth thermal wave for realistic demonstration without jarring random jumps.
 */
function computeSimulatedTemperature(step: number, motorOn: boolean): number {
  const slowWave = Math.sin(step * 0.085) * 3.1;
  const secondaryWave = Math.cos(step * 0.032) * 0.9;
  const coolingOffset = motorOn ? -0.45 : 0.25;
  const raw = BASE_TEMP_C + slowWave + secondaryWave + coolingOffset;
  return Math.round(Math.max(20.0, Math.min(38.0, raw)) * 10) / 10;
}

function computeSimulatedHumidity(step: number, temperatureC: number): number {
  const tempEffect = (BASE_TEMP_C - temperatureC) * 1.15;
  const drift = Math.sin(step * 0.045 + 1.2) * 3.5;
  const raw = BASE_HUMIDITY_PERCENT + tempEffect + drift;
  return Math.round(Math.max(30, Math.min(82, raw)) * 10) / 10;
}

function makeEventId(prefix: string, step: number, index: number): string {
  return `${prefix}-${step}-${index}`;
}

/**
 * Generates 24 hours of deterministic demonstration telemetry at 5-minute intervals (288 points).
 */
export function createInitialSimulationState(
  thresholds: ThresholdConfig,
  operatingMode: OperatingMode,
  manualControl: ManualControlState,
  now: Date = new Date()
): SimulationState {
  const totalPoints = 288;
  const history: HistoryPoint[] = [];
  const events: SystemEvent[] = [];

  let motorOn: boolean = false;
  let prevTemp = BASE_TEMP_C;
  let prevHumidity = BASE_HUMIDITY_PERCENT;

  for (let i = totalPoints - 1; i >= 0; i--) {
    const stepIndex = totalPoints - 1 - i;
    const pointTime = new Date(now.getTime() - i * 5 * 60 * 1000);
    const iso = pointTime.toISOString();

    const temp = computeSimulatedTemperature(stepIndex, motorOn);
    const humidity = computeSimulatedHumidity(stepIndex, temp);

    const nextMotorOn: boolean =
      operatingMode === "AUTO"
        ? evaluateHysteresisMotorState(temp, motorOn, thresholds)
        : manualControl.motorOn;

    const pwm =
      operatingMode === "AUTO"
        ? computeAutoCommandedPwm(temp, nextMotorOn, thresholds)
        : nextMotorOn
          ? manualControl.pwmPercent
          : 0;

    if (i < 42 && operatingMode === "AUTO" && nextMotorOn !== motorOn) {
      if (nextMotorOn) {
        events.push({
          id: makeEventId("seed-th", stepIndex, 1),
          type: "threshold_crossed",
          severity: "warning",
          message: `Temperature crossed activation threshold (${thresholds.activationTempC.toFixed(1)}°C)`,
          detail: `DHT11 measured ${temp.toFixed(1)}°C`,
          timestamp: iso,
        });
        events.push({
          id: makeEventId("seed-on", stepIndex, 2),
          type: "motor_on",
          severity: "normal",
          message: "Motor switched ON (AUTO)",
          detail: `Commanded PWM set to ${pwm}%`,
          timestamp: iso,
        });
      } else {
        events.push({
          id: makeEventId("seed-clr", stepIndex, 3),
          type: "threshold_cleared",
          severity: "info",
          message: `Temperature fell below deactivation threshold (${thresholds.deactivationTempC.toFixed(1)}°C)`,
          detail: `DHT11 measured ${temp.toFixed(1)}°C`,
          timestamp: iso,
        });
        events.push({
          id: makeEventId("seed-off", stepIndex, 4),
          type: "motor_off",
          severity: "info",
          message: "Motor switched OFF (AUTO)",
          detail: "Commanded PWM set to 0%",
          timestamp: iso,
        });
      }
    }

    motorOn = nextMotorOn;
    if (i > 0) {
      prevTemp = temp;
      prevHumidity = humidity;
    }

    history.push({
      timestamp: iso,
      label: formatShortTime(iso),
      temperatureC: temp,
      humidityPercent: humidity,
      motorOn,
      commandedPwmPercent: pwm,
    });
  }

  const latest = history[history.length - 1];
  const orderedEvents = events.reverse().slice(0, 40);

  if (orderedEvents.length === 0) {
    orderedEvents.push({
      id: "init-event",
      type: "mode_changed",
      severity: "info",
      message: `Operating mode initialized to ${operatingMode}`,
      detail: `Activation ${thresholds.activationTempC}°C / Deactivation ${thresholds.deactivationTempC}°C`,
      timestamp: now.toISOString(),
    });
  }

  return {
    step: totalPoints,
    temperatureC: latest.temperatureC,
    previousTemperatureC:
      history[history.length - 2]?.temperatureC ?? prevTemp,
    humidityPercent: latest.humidityPercent,
    previousHumidityPercent:
      history[history.length - 2]?.humidityPercent ?? prevHumidity,
    dht11Availability: "simulated",
    motorOn: latest.motorOn,
    commandedPwmPercent: latest.commandedPwmPercent,
    history,
    events: orderedEvents,
    lastUpdated: now.toISOString(),
  };
}

/**
 * Advances the simulation by one tick (called every ~2.5s when running).
 */
export function advanceSimulationStep(
  prev: SimulationState,
  thresholds: ThresholdConfig,
  operatingMode: OperatingMode,
  manualControl: ManualControlState,
  now: Date = new Date()
): SimulationState {
  const nextStep = prev.step + 1;
  const iso = now.toISOString();
  const newEvents: SystemEvent[] = [];

  const dhtAvailable = prev.dht11Availability === "simulated";
  const nextTemp = dhtAvailable
    ? computeSimulatedTemperature(nextStep, prev.motorOn)
    : prev.temperatureC;
  const nextHumidity = dhtAvailable
    ? computeSimulatedHumidity(nextStep, nextTemp)
    : prev.humidityPercent;

  let nextMotorOn = prev.motorOn;
  let nextPwm = prev.commandedPwmPercent;

  if (operatingMode === "AUTO") {
    if (!dhtAvailable) {
      nextMotorOn = false;
      nextPwm = 0;
    } else {
      nextMotorOn = evaluateHysteresisMotorState(
        nextTemp,
        prev.motorOn,
        thresholds
      );
      nextPwm = computeAutoCommandedPwm(nextTemp, nextMotorOn, thresholds);

      if (nextMotorOn !== prev.motorOn) {
        if (nextMotorOn) {
          newEvents.push({
            id: makeEventId("th-cross", nextStep, 1),
            type: "threshold_crossed",
            severity: "warning",
            message: `Temperature crossed activation threshold (${thresholds.activationTempC.toFixed(1)}°C)`,
            detail: `Measured ${nextTemp.toFixed(1)}°C`,
            timestamp: iso,
          });
          newEvents.push({
            id: makeEventId("m-on", nextStep, 2),
            type: "motor_on",
            severity: "normal",
            message: "Motor switched ON (AUTO)",
            detail: `Commanded PWM: ${nextPwm}%`,
            timestamp: iso,
          });
        } else {
          newEvents.push({
            id: makeEventId("th-clear", nextStep, 3),
            type: "threshold_cleared",
            severity: "info",
            message: `Temperature fell below deactivation threshold (${thresholds.deactivationTempC.toFixed(1)}°C)`,
            detail: `Measured ${nextTemp.toFixed(1)}°C`,
            timestamp: iso,
          });
          newEvents.push({
            id: makeEventId("m-off", nextStep, 4),
            type: "motor_off",
            severity: "info",
            message: "Motor switched OFF (AUTO)",
            detail: "Commanded PWM: 0%",
            timestamp: iso,
          });
        }
      }
    }
  } else {
    nextMotorOn = manualControl.motorOn;
    nextPwm = manualControl.motorOn ? manualControl.pwmPercent : 0;
  }

  const nextPoint: HistoryPoint = {
    timestamp: iso,
    label: formatShortTime(iso),
    temperatureC: nextTemp,
    humidityPercent: nextHumidity,
    motorOn: nextMotorOn,
    commandedPwmPercent: nextPwm,
  };

  const nextHistory = [...prev.history.slice(-287), nextPoint];
  const combinedEvents = [...newEvents, ...prev.events].slice(0, 50);

  return {
    ...prev,
    step: nextStep,
    temperatureC: nextTemp,
    previousTemperatureC: prev.temperatureC,
    humidityPercent: nextHumidity,
    previousHumidityPercent: prev.humidityPercent,
    motorOn: nextMotorOn,
    commandedPwmPercent: nextPwm,
    history: nextHistory,
    events: combinedEvents,
    lastUpdated: iso,
  };
}

export function buildTelemetryReadingFromSimulation(
  sim: SimulationState,
  operatingMode: OperatingMode
): TelemetryReading {
  const dhtAvailable = sim.dht11Availability === "simulated";

  return {
    temperatureC: dhtAvailable ? sim.temperatureC : null,
    humidityPercent: dhtAvailable ? sim.humidityPercent : null,
    motorOn: sim.motorOn,
    commandedPwmPercent: sim.commandedPwmPercent,
    operatingMode,
    availability: {
      dht11: sim.dht11Availability,
      motorDriver:
        dhtAvailable || operatingMode === "MANUAL" ? "simulated" : "unavailable",
    },
    timestamp: sim.lastUpdated,
  };
}
