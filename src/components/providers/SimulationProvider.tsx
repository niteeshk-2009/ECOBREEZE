"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  classifyHumidityStatus,
  classifyTemperatureStatus,
  computeAutoCommandedPwm,
  DEFAULT_THRESHOLDS,
  determineAutoControlPhase,
  determineSystemCondition,
  determineTemperatureTrend,
  evaluateHysteresisMotorState,
  validateThresholds,
  type ThresholdValidationResult,
} from "@/lib/control-logic";
import {
  Esp32HardwareProviderStub,
  MockTelemetryProvider,
} from "@/lib/hardware-provider";
import {
  advanceSimulationStep,
  createInitialSimulationState,
  type SimulationState,
} from "@/lib/simulation";
import type {
  HistoryPoint,
  HumidityStatus,
  TelemetryReading,
  TemperatureStatus,
  TemperatureTrend,
} from "@/types/sensor";
import type {
  AutoControlPhase,
  DataSourceMode,
  HardwareProviderStatus,
  LayoutDensity,
  ManualControlState,
  OperatingMode,
  SystemCondition,
  SystemConfig,
  SystemEvent,
  ThresholdConfig,
} from "@/types/system";

interface SimulationContextValue {
  telemetry: TelemetryReading;
  providerStatus: HardwareProviderStatus;
  dataSourceMode: DataSourceMode;
  operatingMode: OperatingMode;
  thresholds: ThresholdConfig;
  manualControl: ManualControlState;
  config: SystemConfig;
  isRunning: boolean;
  history: HistoryPoint[];
  events: SystemEvent[];
  temperatureStatus: TemperatureStatus;
  humidityStatus: HumidityStatus;
  temperatureTrend: TemperatureTrend;
  autoControlPhase: AutoControlPhase;
  systemCondition: SystemCondition;
  lastLiquidChangeTimestamp: string;
  pauseSimulation: () => void;
  resumeSimulation: () => void;
  resetSimulation: () => void;
  setOperatingMode: (mode: OperatingMode) => void;
  setManualMotorOn: (on: boolean) => void;
  setManualPwm: (pwmPercent: number) => void;
  applyThresholds: (next: ThresholdConfig) => ThresholdValidationResult;
  resetThresholds: () => void;
  setDefaultOperatingMode: (mode: OperatingMode) => void;
  setDemoSimulationEnabled: (enabled: boolean) => void;
  setLayoutDensity: (density: LayoutDensity) => void;
  toggleSimulatedLiquidState: () => void;
  toggleSimulatedSensorAvailability: (
    sensor: "dht11" | "opticalLiquidSensor"
  ) => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

const DETERMINISTIC_SEED_DATE = new Date("2026-12-08T09:30:00.000Z");

const INITIAL_CONFIG: SystemConfig = {
  thresholds: DEFAULT_THRESHOLDS,
  defaultOperatingMode: "AUTO",
  temperatureUnit: "C",
  demoSimulationEnabled: true,
  layoutDensity: "comfortable",
};

const INITIAL_MANUAL: ManualControlState = {
  motorOn: false,
  pwmPercent: 60,
};

export function SimulationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [config, setConfig] = useState<SystemConfig>(INITIAL_CONFIG);
  const [operatingMode, setOperatingModeState] = useState<OperatingMode>("AUTO");
  const [manualControl, setManualControl] =
    useState<ManualControlState>(INITIAL_MANUAL);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState(
      INITIAL_CONFIG.thresholds,
      "AUTO",
      INITIAL_MANUAL,
      DETERMINISTIC_SEED_DATE
    )
  );

  // Sync timestamps to current local time once mounted on the client
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setSimState(
        createInitialSimulationState(
          INITIAL_CONFIG.thresholds,
          "AUTO",
          INITIAL_MANUAL,
          new Date()
        )
      );
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Periodic simulation tick when Demo Mode is active and not paused
  useEffect(() => {
    if (!config.demoSimulationEnabled || !isRunning) {
      return;
    }

    const timer = window.setInterval(() => {
      setSimState((prev) =>
        advanceSimulationStep(
          prev,
          config.thresholds,
          operatingMode,
          manualControl,
          new Date()
        )
      );
    }, 2500);

    return () => window.clearInterval(timer);
  }, [
    config.demoSimulationEnabled,
    config.thresholds,
    isRunning,
    operatingMode,
    manualControl,
  ]);

  const dataSourceMode: DataSourceMode = config.demoSimulationEnabled
    ? "demo"
    : "hardware";

  const provider = useMemo(() => {
    if (dataSourceMode === "demo") {
      return new MockTelemetryProvider(simState, operatingMode);
    }
    return new Esp32HardwareProviderStub(operatingMode);
  }, [dataSourceMode, simState, operatingMode]);

  const telemetry = useMemo(() => provider.getLatestReading(), [provider]);
  const providerStatus = provider.status;

  const pauseSimulation = useCallback(() => {
    setIsRunning(false);
  }, []);

  const resumeSimulation = useCallback(() => {
    setIsRunning(true);
  }, []);

  const resetSimulation = useCallback(() => {
    const now = new Date();
    setOperatingModeState(config.defaultOperatingMode);
    setManualControl(INITIAL_MANUAL);
    setSimState(
      createInitialSimulationState(
        config.thresholds,
        config.defaultOperatingMode,
        INITIAL_MANUAL,
        now
      )
    );
    setIsRunning(true);
  }, [config.defaultOperatingMode, config.thresholds]);

  const setOperatingMode = useCallback(
    (mode: OperatingMode) => {
      if (mode === operatingMode) return;
      const nowIso = new Date().toISOString();
      setOperatingModeState(mode);

      setSimState((prev) => {
        const nextMotorOn =
          mode === "AUTO"
            ? prev.dht11Availability === "simulated"
              ? evaluateHysteresisMotorState(
                  prev.temperatureC,
                  prev.motorOn,
                  config.thresholds
                )
              : false
            : manualControl.motorOn;

        const nextPwm =
          mode === "AUTO"
            ? computeAutoCommandedPwm(
                prev.temperatureC,
                nextMotorOn,
                config.thresholds
              )
            : manualControl.motorOn
              ? manualControl.pwmPercent
              : 0;

        const modeEvent: SystemEvent = {
          id: `mode-${Date.now()}`,
          type: "mode_changed",
          severity: "info",
          message: `Operating mode changed to ${mode}`,
          detail:
            mode === "MANUAL"
              ? "Manual control overrides automatic temperature thresholds"
              : `Automatic hysteresis active (${config.thresholds.deactivationTempC}°C – ${config.thresholds.activationTempC}°C)`,
          timestamp: nowIso,
        };

        return {
          ...prev,
          motorOn: nextMotorOn,
          commandedPwmPercent: nextPwm,
          events: [modeEvent, ...prev.events].slice(0, 50),
          lastUpdated: nowIso,
        };
      });
    },
    [config.thresholds, manualControl, operatingMode]
  );

  const setManualMotorOn = useCallback(
    (on: boolean) => {
      const nowIso = new Date().toISOString();
      const nextManual: ManualControlState = {
        ...manualControl,
        motorOn: on,
      };
      setManualControl(nextManual);

      if (operatingMode === "MANUAL") {
        setSimState((prev) => {
          const nextPwm = on ? nextManual.pwmPercent : 0;
          const ev: SystemEvent = {
            id: `manual-sw-${Date.now()}`,
            type: on ? "motor_on" : "motor_off",
            severity: on ? "normal" : "info",
            message: on
              ? "Motor switched ON (MANUAL)"
              : "Motor switched OFF (MANUAL)",
            detail: `Commanded PWM output: ${nextPwm}%`,
            timestamp: nowIso,
          };
          return {
            ...prev,
            motorOn: on,
            commandedPwmPercent: nextPwm,
            events: [ev, ...prev.events].slice(0, 50),
            lastUpdated: nowIso,
          };
        });
      }
    },
    [manualControl, operatingMode]
  );

  const setManualPwm = useCallback(
    (pwmPercent: number) => {
      const clamped = Math.max(0, Math.min(100, Math.round(pwmPercent)));
      const nextManual: ManualControlState = {
        ...manualControl,
        pwmPercent: clamped,
      };
      setManualControl(nextManual);

      if (operatingMode === "MANUAL") {
        setSimState((prev) => ({
          ...prev,
          commandedPwmPercent: nextManual.motorOn ? clamped : 0,
          lastUpdated: new Date().toISOString(),
        }));
      }
    },
    [manualControl, operatingMode]
  );

  const applyThresholds = useCallback(
    (next: ThresholdConfig): ThresholdValidationResult => {
      const validation = validateThresholds(next);
      if (!validation.valid) {
        return validation;
      }

      const nowIso = new Date().toISOString();
      setConfig((prev) => ({ ...prev, thresholds: next }));

      setSimState((prev) => {
        const nextMotorOn =
          operatingMode === "AUTO" && prev.dht11Availability === "simulated"
            ? evaluateHysteresisMotorState(
                prev.temperatureC,
                prev.motorOn,
                next
              )
            : prev.motorOn;

        const nextPwm =
          operatingMode === "AUTO"
            ? computeAutoCommandedPwm(prev.temperatureC, nextMotorOn, next)
            : prev.commandedPwmPercent;

        const ev: SystemEvent = {
          id: `cfg-${Date.now()}`,
          type: "config_updated",
          severity: "info",
          message: `Temperature thresholds updated (${next.deactivationTempC.toFixed(1)}°C / ${next.activationTempC.toFixed(1)}°C)`,
          detail: "Hysteresis control band updated in demonstration state",
          timestamp: nowIso,
        };

        return {
          ...prev,
          motorOn: nextMotorOn,
          commandedPwmPercent: nextPwm,
          events: [ev, ...prev.events].slice(0, 50),
          lastUpdated: nowIso,
        };
      });

      return { valid: true };
    },
    [operatingMode]
  );

  const resetThresholds = useCallback(() => {
    applyThresholds(DEFAULT_THRESHOLDS);
  }, [applyThresholds]);

  const setDefaultOperatingMode = useCallback((mode: OperatingMode) => {
    setConfig((prev) => ({ ...prev, defaultOperatingMode: mode }));
  }, []);

  const setDemoSimulationEnabled = useCallback((enabled: boolean) => {
    setConfig((prev) => ({ ...prev, demoSimulationEnabled: enabled }));
  }, []);

  const setLayoutDensity = useCallback((density: LayoutDensity) => {
    setConfig((prev) => ({ ...prev, layoutDensity: density }));
  }, []);

  const toggleSimulatedLiquidState = useCallback(() => {
    const nowIso = new Date().toISOString();
    setSimState((prev) => {
      if (prev.liquidAvailability !== "simulated") return prev;
      const nextDetected = !prev.liquidDetected;
      const ev: SystemEvent = {
        id: `liq-manual-${Date.now()}`,
        type: "liquid_changed",
        severity: nextDetected ? "warning" : "info",
        message: nextDetected
          ? "Optical sensor state changed: Liquid Detected"
          : "Optical sensor state changed: Not Detected",
        detail: "Simulated optical detection test toggle",
        timestamp: nowIso,
      };
      return {
        ...prev,
        liquidDetected: nextDetected,
        lastLiquidChangeTimestamp: nowIso,
        events: [ev, ...prev.events].slice(0, 50),
        lastUpdated: nowIso,
      };
    });
  }, []);

  const toggleSimulatedSensorAvailability = useCallback(
    (sensor: "dht11" | "opticalLiquidSensor") => {
      const nowIso = new Date().toISOString();
      setSimState((prev) => {
        if (sensor === "dht11") {
          const nextStatus =
            prev.dht11Availability === "simulated"
              ? "unavailable"
              : "simulated";
          const ev: SystemEvent = {
            id: `avail-dht-${Date.now()}`,
            type: "sensor_unavailable",
            severity: nextStatus === "unavailable" ? "critical" : "info",
            message:
              nextStatus === "unavailable"
                ? "Sensor unavailable: DHT11"
                : "DHT11 simulation restored",
            detail:
              nextStatus === "unavailable"
                ? "Simulated fault state for DHT11 temperature/humidity sensor"
                : "DHT11 demonstration stream resumed",
            timestamp: nowIso,
          };
          return {
            ...prev,
            dht11Availability: nextStatus,
            motorOn:
              nextStatus === "unavailable" && operatingMode === "AUTO"
                ? false
                : prev.motorOn,
            commandedPwmPercent:
              nextStatus === "unavailable" && operatingMode === "AUTO"
                ? 0
                : prev.commandedPwmPercent,
            events: [ev, ...prev.events].slice(0, 50),
            lastUpdated: nowIso,
          };
        }

        const nextStatus =
          prev.liquidAvailability === "simulated"
            ? "unavailable"
            : "simulated";
        const ev: SystemEvent = {
          id: `avail-liq-${Date.now()}`,
          type: "sensor_unavailable",
          severity: nextStatus === "unavailable" ? "critical" : "info",
          message:
            nextStatus === "unavailable"
              ? "Sensor unavailable: Optical Liquid Level Sensor"
              : "Optical Liquid Level Sensor simulation restored",
          detail:
            nextStatus === "unavailable"
              ? "Simulated fault state for optical liquid-level sensor"
              : "Optical detection demonstration stream resumed",
          timestamp: nowIso,
        };
        return {
          ...prev,
          liquidAvailability: nextStatus,
          events: [ev, ...prev.events].slice(0, 50),
          lastUpdated: nowIso,
        };
      });
    },
    [operatingMode]
  );

  const temperatureStatus = useMemo(
    () => classifyTemperatureStatus(telemetry.temperatureC, config.thresholds),
    [telemetry.temperatureC, config.thresholds]
  );

  const humidityStatus = useMemo(
    () => classifyHumidityStatus(telemetry.humidityPercent),
    [telemetry.humidityPercent]
  );

  const temperatureTrend = useMemo(
    () =>
      determineTemperatureTrend(
        telemetry.temperatureC,
        simState.previousTemperatureC
      ),
    [telemetry.temperatureC, simState.previousTemperatureC]
  );

  const autoControlPhase = useMemo(
    () =>
      determineAutoControlPhase(
        operatingMode,
        telemetry.temperatureC,
        telemetry.motorOn,
        config.thresholds
      ),
    [operatingMode, telemetry.temperatureC, telemetry.motorOn, config.thresholds]
  );

  const systemCondition = useMemo(
    () =>
      determineSystemCondition({
        dataSourceMode,
        temperatureStatus,
        availability: telemetry.availability,
        liquidDetected: telemetry.liquidDetected,
      }),
    [
      dataSourceMode,
      temperatureStatus,
      telemetry.availability,
      telemetry.liquidDetected,
    ]
  );

  const value: SimulationContextValue = {
    telemetry,
    providerStatus,
    dataSourceMode,
    operatingMode,
    thresholds: config.thresholds,
    manualControl,
    config,
    isRunning,
    history: simState.history,
    events: simState.events,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    autoControlPhase,
    systemCondition,
    lastLiquidChangeTimestamp: simState.lastLiquidChangeTimestamp,
    pauseSimulation,
    resumeSimulation,
    resetSimulation,
    setOperatingMode,
    setManualMotorOn,
    setManualPwm,
    applyThresholds,
    resetThresholds,
    setDefaultOperatingMode,
    setDemoSimulationEnabled,
    setLayoutDensity,
    toggleSimulatedLiquidState,
    toggleSimulatedSensorAvailability,
  };

  return (
    <SimulationContext.Provider value={value}>
      {children}
    </SimulationContext.Provider>
  );
}

export function useSimulationContext(): SimulationContextValue {
  const ctx = useContext(SimulationContext);
  if (!ctx) {
    throw new Error(
      "useSimulationContext must be used inside a SimulationProvider"
    );
  }
  return ctx;
}
