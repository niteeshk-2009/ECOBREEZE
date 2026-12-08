"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from "react";
import {
  classifyHumidityStatus,
  classifyTemperatureStatus,
  computeAutoCommandedPwm,
  DEFAULT_THRESHOLDS,
  determineAutoControlPhase,
  determineReadingTrend,
  determineSystemCondition,
  evaluateHysteresisMotorState,
  validateThresholds,
  type ThresholdValidationResult,
} from "@/lib/control-logic";
import {
  closeFanCycle,
  createDemoSeedCycles,
  fanHistoryProvider,
  openFanCycle,
  updateActiveCycleCommand,
} from "@/lib/fan-history-store";
import {
  Esp32HardwareProviderStub,
  MockTelemetryProvider,
} from "@/lib/hardware-provider";
import {
  advanceSimulationStep,
  createInitialSimulationState,
  type SimulationState,
} from "@/lib/simulation";
import type { FanOperationCycle } from "@/types/history";
import type {
  HistoryPoint,
  HumidityStatus,
  ReadingTrend,
  TelemetryReading,
  TemperatureStatus,
} from "@/types/sensor";
import type {
  AutoControlPhase,
  DataSourceMode,
  HardwareProviderStatus,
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
  fanCycles: FanOperationCycle[];
  temperatureStatus: TemperatureStatus;
  humidityStatus: HumidityStatus;
  temperatureTrend: ReadingTrend;
  humidityTrend: ReadingTrend;
  autoControlPhase: AutoControlPhase;
  systemCondition: SystemCondition;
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
  toggleDht11Availability: () => void;
  clearDemoFanHistory: () => void;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

const DETERMINISTIC_SEED_DATE = new Date("2026-12-08T09:30:00.000Z");

const INITIAL_CONFIG: SystemConfig = {
  thresholds: DEFAULT_THRESHOLDS,
  defaultOperatingMode: "AUTO",
  temperatureUnit: "C",
  demoSimulationEnabled: false,
};

const INITIAL_MANUAL: ManualControlState = {
  motorOn: false,
  pwmPercent: 60,
};

interface ProviderInternalState {
  config: SystemConfig;
  operatingMode: OperatingMode;
  manualControl: ManualControlState;
  isRunning: boolean;
  sim: SimulationState;
  demoCycles: FanOperationCycle[];
  hardwareCycles: FanOperationCycle[];
  hydrated: boolean;
}

type ProviderAction =
  | {
      type: "HYDRATE";
      now: Date;
      demoCycles: FanOperationCycle[];
      hardwareCycles: FanOperationCycle[];
    }
  | { type: "TICK"; now: Date }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "RESET_SIM"; now: Date }
  | { type: "SET_OPERATING_MODE"; mode: OperatingMode; now: Date }
  | { type: "SET_MANUAL_ON"; on: boolean; now: Date }
  | { type: "SET_MANUAL_PWM"; pwmPercent: number; now: Date }
  | { type: "APPLY_THRESHOLDS"; thresholds: ThresholdConfig; now: Date }
  | { type: "SET_DEFAULT_MODE"; mode: OperatingMode }
  | { type: "SET_DEMO_ENABLED"; enabled: boolean; now: Date }
  | { type: "TOGGLE_DHT11"; now: Date }
  | { type: "CLEAR_DEMO_HISTORY"; now: Date };

function syncDemoCyclesOnTransition(params: {
  prevMotorOn: boolean;
  nextMotorOn: boolean;
  nextPwm: number;
  mode: OperatingMode;
  tempC: number | null;
  reason: string;
  cycleKey: string;
  timestamp: string;
  cycles: FanOperationCycle[];
}): FanOperationCycle[] {
  const {
    prevMotorOn,
    nextMotorOn,
    nextPwm,
    mode,
    tempC,
    reason,
    cycleKey,
    timestamp,
    cycles,
  } = params;

  if (!prevMotorOn && nextMotorOn) {
    return openFanCycle(cycles, {
      source: "demo",
      cycleKey,
      startedAt: timestamp,
      commandedPwmPercent: nextPwm,
      mode,
      activationReason: reason,
      startTempC: tempC,
    });
  }

  if (prevMotorOn && !nextMotorOn) {
    return closeFanCycle(cycles, {
      source: "demo",
      stoppedAt: timestamp,
      stopTempC: tempC,
    });
  }

  if (nextMotorOn) {
    return updateActiveCycleCommand(cycles, "demo", nextPwm, mode);
  }

  return cycles;
}

function providerReducer(
  state: ProviderInternalState,
  action: ProviderAction
): ProviderInternalState {
  switch (action.type) {
    case "HYDRATE": {
      const sim = createInitialSimulationState(
        state.config.thresholds,
        state.operatingMode,
        state.manualControl,
        action.now
      );
      return {
        ...state,
        sim,
        demoCycles: action.demoCycles,
        hardwareCycles: action.hardwareCycles,
        hydrated: true,
      };
    }

    case "TICK": {
      if (!state.config.demoSimulationEnabled || !state.isRunning) {
        return state;
      }
      const nextSim = advanceSimulationStep(
        state.sim,
        state.config.thresholds,
        state.operatingMode,
        state.manualControl,
        action.now
      );
      const reason =
        state.operatingMode === "AUTO"
          ? `Temperature >= ${state.config.thresholds.activationTempC.toFixed(1)}°C activation threshold (Simulated)`
          : "Manual ON command (Simulated)";

      const nextDemoCycles = syncDemoCyclesOnTransition({
        prevMotorOn: state.sim.motorOn,
        nextMotorOn: nextSim.motorOn,
        nextPwm: nextSim.commandedPwmPercent,
        mode: state.operatingMode,
        tempC:
          nextSim.dht11Availability === "simulated"
            ? nextSim.temperatureC
            : null,
        reason,
        cycleKey: `demo-tick-${nextSim.step}`,
        timestamp: nextSim.lastUpdated,
        cycles: state.demoCycles,
      });

      return { ...state, sim: nextSim, demoCycles: nextDemoCycles };
    }

    case "PAUSE":
      return { ...state, isRunning: false };

    case "RESUME":
      return { ...state, isRunning: true };

    case "RESET_SIM": {
      const nowIso = action.now.toISOString();
      const closedCycles = closeFanCycle(state.demoCycles, {
        source: "demo",
        stoppedAt: nowIso,
        stopTempC:
          state.sim.dht11Availability === "simulated"
            ? state.sim.temperatureC
            : null,
      });
      const nextMode = state.config.defaultOperatingMode;
      const nextSim = createInitialSimulationState(
        state.config.thresholds,
        nextMode,
        INITIAL_MANUAL,
        action.now
      );
      const nextDemoCycles = nextSim.motorOn
        ? openFanCycle(closedCycles, {
            source: "demo",
            cycleKey: `demo-reset-${action.now.getTime()}`,
            startedAt: nowIso,
            commandedPwmPercent: nextSim.commandedPwmPercent,
            mode: nextMode,
            activationReason:
              nextMode === "AUTO"
                ? `Temperature >= ${state.config.thresholds.activationTempC.toFixed(1)}°C (Simulation Reset)`
                : "Manual ON command (Simulation Reset)",
            startTempC: nextSim.temperatureC,
          })
        : closedCycles;

      return {
        ...state,
        operatingMode: nextMode,
        manualControl: INITIAL_MANUAL,
        isRunning: true,
        sim: nextSim,
        demoCycles: nextDemoCycles,
      };
    }

    case "SET_OPERATING_MODE": {
      if (action.mode === state.operatingMode) return state;
      const nowIso = action.now.toISOString();
      const prev = state.sim;
      const dhtAvailable = prev.dht11Availability === "simulated";

      const nextMotorOn =
        action.mode === "AUTO"
          ? dhtAvailable
            ? evaluateHysteresisMotorState(
                prev.temperatureC,
                prev.motorOn,
                state.config.thresholds
              )
            : false
          : state.manualControl.motorOn;

      const nextPwm =
        action.mode === "AUTO"
          ? computeAutoCommandedPwm(
              prev.temperatureC,
              nextMotorOn,
              state.config.thresholds
            )
          : state.manualControl.motorOn
            ? state.manualControl.pwmPercent
            : 0;

      const modeEvent: SystemEvent = {
        id: `mode-${action.now.getTime()}`,
        type: "mode_changed",
        severity: "info",
        message: `Operating mode changed to ${action.mode}`,
        detail:
          action.mode === "MANUAL"
            ? "Manual override active"
            : `Hysteresis ${state.config.thresholds.deactivationTempC}°C – ${state.config.thresholds.activationTempC}°C`,
        timestamp: nowIso,
      };

      const nextSim: SimulationState = {
        ...prev,
        motorOn: nextMotorOn,
        commandedPwmPercent: nextPwm,
        events: [modeEvent, ...prev.events].slice(0, 50),
        lastUpdated: nowIso,
      };

      const nextDemoCycles = state.config.demoSimulationEnabled
        ? syncDemoCyclesOnTransition({
            prevMotorOn: prev.motorOn,
            nextMotorOn,
            nextPwm,
            mode: action.mode,
            tempC: dhtAvailable ? prev.temperatureC : null,
            reason:
              action.mode === "MANUAL"
                ? "Operating mode switched to MANUAL (Simulated)"
                : `Operating mode switched to AUTO (>= ${state.config.thresholds.activationTempC.toFixed(1)}°C)`,
            cycleKey: `demo-mode-${action.now.getTime()}`,
            timestamp: nowIso,
            cycles: state.demoCycles,
          })
        : state.demoCycles;

      return {
        ...state,
        operatingMode: action.mode,
        sim: nextSim,
        demoCycles: nextDemoCycles,
      };
    }

    case "SET_MANUAL_ON": {
      const nowIso = action.now.toISOString();
      const nextManual: ManualControlState = {
        ...state.manualControl,
        motorOn: action.on,
      };

      if (state.operatingMode !== "MANUAL") {
        return { ...state, manualControl: nextManual };
      }

      const prev = state.sim;
      const nextPwm = action.on ? nextManual.pwmPercent : 0;
      const ev: SystemEvent = {
        id: `manual-sw-${action.now.getTime()}`,
        type: action.on ? "motor_on" : "motor_off",
        severity: action.on ? "normal" : "info",
        message: action.on
          ? "Motor switched ON (MANUAL)"
          : "Motor switched OFF (MANUAL)",
        detail: `Commanded PWM: ${nextPwm}%`,
        timestamp: nowIso,
      };

      const nextSim: SimulationState = {
        ...prev,
        motorOn: action.on,
        commandedPwmPercent: nextPwm,
        events: [ev, ...prev.events].slice(0, 50),
        lastUpdated: nowIso,
      };

      const nextDemoCycles = state.config.demoSimulationEnabled
        ? syncDemoCyclesOnTransition({
            prevMotorOn: prev.motorOn,
            nextMotorOn: action.on,
            nextPwm,
            mode: "MANUAL",
            tempC:
              prev.dht11Availability === "simulated"
                ? prev.temperatureC
                : null,
            reason: "Manual ON command (Simulated)",
            cycleKey: `demo-manual-${action.now.getTime()}`,
            timestamp: nowIso,
            cycles: state.demoCycles,
          })
        : state.demoCycles;

      return {
        ...state,
        manualControl: nextManual,
        sim: nextSim,
        demoCycles: nextDemoCycles,
      };
    }

    case "SET_MANUAL_PWM": {
      const clamped = Math.max(0, Math.min(100, Math.round(action.pwmPercent)));
      const nextManual: ManualControlState = {
        ...state.manualControl,
        pwmPercent: clamped,
      };

      if (state.operatingMode !== "MANUAL") {
        return { ...state, manualControl: nextManual };
      }

      const nextPwm = nextManual.motorOn ? clamped : 0;
      const nextSim: SimulationState = {
        ...state.sim,
        commandedPwmPercent: nextPwm,
        lastUpdated: action.now.toISOString(),
      };

      const nextDemoCycles =
        state.config.demoSimulationEnabled && nextManual.motorOn
          ? updateActiveCycleCommand(
              state.demoCycles,
              "demo",
              nextPwm,
              "MANUAL"
            )
          : state.demoCycles;

      return {
        ...state,
        manualControl: nextManual,
        sim: nextSim,
        demoCycles: nextDemoCycles,
      };
    }

    case "APPLY_THRESHOLDS": {
      const nowIso = action.now.toISOString();
      const prev = state.sim;
      const dhtAvailable = prev.dht11Availability === "simulated";

      const nextMotorOn =
        state.operatingMode === "AUTO" && dhtAvailable
          ? evaluateHysteresisMotorState(
              prev.temperatureC,
              prev.motorOn,
              action.thresholds
            )
          : prev.motorOn;

      const nextPwm =
        state.operatingMode === "AUTO"
          ? computeAutoCommandedPwm(
              prev.temperatureC,
              nextMotorOn,
              action.thresholds
            )
          : prev.commandedPwmPercent;

      const ev: SystemEvent = {
        id: `cfg-${action.now.getTime()}`,
        type: "config_updated",
        severity: "info",
        message: `Thresholds updated (${action.thresholds.deactivationTempC.toFixed(1)}°C / ${action.thresholds.activationTempC.toFixed(1)}°C)`,
        detail: "Hysteresis deadband updated",
        timestamp: nowIso,
      };

      const nextSim: SimulationState = {
        ...prev,
        motorOn: nextMotorOn,
        commandedPwmPercent: nextPwm,
        events: [ev, ...prev.events].slice(0, 50),
        lastUpdated: nowIso,
      };

      const nextDemoCycles = state.config.demoSimulationEnabled
        ? syncDemoCyclesOnTransition({
            prevMotorOn: prev.motorOn,
            nextMotorOn,
            nextPwm,
            mode: state.operatingMode,
            tempC: dhtAvailable ? prev.temperatureC : null,
            reason: `Threshold update — Temperature >= ${action.thresholds.activationTempC.toFixed(1)}°C (Simulated)`,
            cycleKey: `demo-th-${action.now.getTime()}`,
            timestamp: nowIso,
            cycles: state.demoCycles,
          })
        : state.demoCycles;

      return {
        ...state,
        config: { ...state.config, thresholds: action.thresholds },
        sim: nextSim,
        demoCycles: nextDemoCycles,
      };
    }

    case "SET_DEFAULT_MODE":
      return {
        ...state,
        config: { ...state.config, defaultOperatingMode: action.mode },
      };

    case "SET_DEMO_ENABLED": {
      const nowIso = action.now.toISOString();
      if (action.enabled) {
        const freshSim = createInitialSimulationState(
          state.config.thresholds,
          state.operatingMode,
          state.manualControl,
          action.now
        );
        const seedOrExisting =
          state.demoCycles.length > 0
            ? state.demoCycles
            : createDemoSeedCycles(action.now);

        const nextDemoCycles = freshSim.motorOn
          ? openFanCycle(seedOrExisting, {
              source: "demo",
              cycleKey: `demo-start-${action.now.getTime()}`,
              startedAt: nowIso,
              commandedPwmPercent: freshSim.commandedPwmPercent,
              mode: state.operatingMode,
              activationReason:
                state.operatingMode === "AUTO"
                  ? `Temperature >= ${state.config.thresholds.activationTempC.toFixed(1)}°C (Simulated)`
                  : "Manual ON command (Simulated)",
              startTempC: freshSim.temperatureC,
            })
          : seedOrExisting;

        return {
          ...state,
          config: { ...state.config, demoSimulationEnabled: true },
          isRunning: true,
          sim: freshSim,
          demoCycles: nextDemoCycles,
        };
      }

      // Turning Demo Mode OFF closes any open demo cycle without touching hardware cycles
      const closedDemo = closeFanCycle(state.demoCycles, {
        source: "demo",
        stoppedAt: nowIso,
        stopTempC:
          state.sim.dht11Availability === "simulated"
            ? state.sim.temperatureC
            : null,
      });

      return {
        ...state,
        config: { ...state.config, demoSimulationEnabled: false },
        demoCycles: closedDemo,
      };
    }

    case "TOGGLE_DHT11": {
      const nowIso = action.now.toISOString();
      const prev = state.sim;
      const nextStatus =
        prev.dht11Availability === "simulated" ? "unavailable" : "simulated";
      const nextMotorOn =
        nextStatus === "unavailable" && state.operatingMode === "AUTO"
          ? false
          : prev.motorOn;
      const nextPwm =
        nextStatus === "unavailable" && state.operatingMode === "AUTO"
          ? 0
          : prev.commandedPwmPercent;

      const ev: SystemEvent = {
        id: `avail-dht-${action.now.getTime()}`,
        type: "sensor_unavailable",
        severity: nextStatus === "unavailable" ? "critical" : "info",
        message:
          nextStatus === "unavailable"
            ? "DHT11 sensor unavailable"
            : "DHT11 sensor reading restored",
        detail:
          nextStatus === "unavailable"
            ? "Simulated DHT11 fault active"
            : "Simulated DHT11 stream active",
        timestamp: nowIso,
      };

      const nextSim: SimulationState = {
        ...prev,
        dht11Availability: nextStatus,
        motorOn: nextMotorOn,
        commandedPwmPercent: nextPwm,
        events: [ev, ...prev.events].slice(0, 50),
        lastUpdated: nowIso,
      };

      const nextDemoCycles = state.config.demoSimulationEnabled
        ? syncDemoCyclesOnTransition({
            prevMotorOn: prev.motorOn,
            nextMotorOn,
            nextPwm,
            mode: state.operatingMode,
            tempC: nextStatus === "simulated" ? prev.temperatureC : null,
            reason: "DHT11 reading restored in AUTO mode (Simulated)",
            cycleKey: `demo-dht-${action.now.getTime()}`,
            timestamp: nowIso,
            cycles: state.demoCycles,
          })
        : state.demoCycles;

      return {
        ...state,
        sim: nextSim,
        demoCycles: nextDemoCycles,
      };
    }

    case "CLEAR_DEMO_HISTORY": {
      const fresh = createDemoSeedCycles(action.now);
      return {
        ...state,
        demoCycles: fresh,
      };
    }

    default:
      return state;
  }
}

export function SimulationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [initialSim] = useState<SimulationState>(() =>
    createInitialSimulationState(
      INITIAL_CONFIG.thresholds,
      "AUTO",
      INITIAL_MANUAL,
      DETERMINISTIC_SEED_DATE
    )
  );

  const [state, dispatch] = useReducer(providerReducer, {
    config: INITIAL_CONFIG,
    operatingMode: "AUTO",
    manualControl: INITIAL_MANUAL,
    isRunning: true,
    sim: initialSim,
    demoCycles: [],
    hardwareCycles: [],
    hydrated: false,
  });

  // Hydrate persisted Demo and Hardware cycle history from localStorage on client mount
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const now = new Date();
      const savedDemo = fanHistoryProvider.loadCycles("demo");
      const savedHardware = fanHistoryProvider.loadCycles("hardware");
      dispatch({
        type: "HYDRATE",
        now,
        demoCycles:
          savedDemo.length > 0 ? savedDemo : createDemoSeedCycles(now),
        hardwareCycles: savedHardware,
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Persist Demo and Hardware cycle records separately whenever updated
  useEffect(() => {
    if (!state.hydrated) return;
    fanHistoryProvider.saveCycles("demo", state.demoCycles);
    fanHistoryProvider.saveCycles("hardware", state.hardwareCycles);
  }, [state.demoCycles, state.hardwareCycles, state.hydrated]);

  // Periodic simulation tick when Demo Mode is explicitly enabled and running
  useEffect(() => {
    if (!state.config.demoSimulationEnabled || !state.isRunning) {
      return;
    }

    const timer = window.setInterval(() => {
      dispatch({ type: "TICK", now: new Date() });
    }, 2500);

    return () => window.clearInterval(timer);
  }, [state.config.demoSimulationEnabled, state.isRunning]);

  const dataSourceMode: DataSourceMode = state.config.demoSimulationEnabled
    ? "demo"
    : "hardware";

  const provider = useMemo(() => {
    if (dataSourceMode === "demo") {
      return new MockTelemetryProvider(state.sim, state.operatingMode);
    }
    return new Esp32HardwareProviderStub(state.operatingMode);
  }, [dataSourceMode, state.sim, state.operatingMode]);

  const telemetry = useMemo(() => provider.getLatestReading(), [provider]);
  const providerStatus = provider.status;

  const fanCycles = useMemo(
    () =>
      dataSourceMode === "demo" ? state.demoCycles : state.hardwareCycles,
    [dataSourceMode, state.demoCycles, state.hardwareCycles]
  );

  const pauseSimulation = useCallback(() => dispatch({ type: "PAUSE" }), []);
  const resumeSimulation = useCallback(() => dispatch({ type: "RESUME" }), []);
  const resetSimulation = useCallback(
    () => dispatch({ type: "RESET_SIM", now: new Date() }),
    []
  );
  const setOperatingMode = useCallback(
    (mode: OperatingMode) =>
      dispatch({ type: "SET_OPERATING_MODE", mode, now: new Date() }),
    []
  );
  const setManualMotorOn = useCallback(
    (on: boolean) => dispatch({ type: "SET_MANUAL_ON", on, now: new Date() }),
    []
  );
  const setManualPwm = useCallback(
    (pwmPercent: number) =>
      dispatch({ type: "SET_MANUAL_PWM", pwmPercent, now: new Date() }),
    []
  );

  const applyThresholds = useCallback(
    (next: ThresholdConfig): ThresholdValidationResult => {
      const validation = validateThresholds(next);
      if (!validation.valid) {
        return validation;
      }
      dispatch({
        type: "APPLY_THRESHOLDS",
        thresholds: next,
        now: new Date(),
      });
      return { valid: true };
    },
    []
  );

  const resetThresholds = useCallback(() => {
    applyThresholds(DEFAULT_THRESHOLDS);
  }, [applyThresholds]);

  const setDefaultOperatingMode = useCallback((mode: OperatingMode) => {
    dispatch({ type: "SET_DEFAULT_MODE", mode });
  }, []);

  const setDemoSimulationEnabled = useCallback((enabled: boolean) => {
    dispatch({ type: "SET_DEMO_ENABLED", enabled, now: new Date() });
  }, []);

  const toggleDht11Availability = useCallback(() => {
    dispatch({ type: "TOGGLE_DHT11", now: new Date() });
  }, []);

  const clearDemoFanHistory = useCallback(() => {
    dispatch({ type: "CLEAR_DEMO_HISTORY", now: new Date() });
  }, []);

  const temperatureStatus = useMemo(
    () =>
      classifyTemperatureStatus(
        telemetry.temperatureC,
        state.config.thresholds
      ),
    [telemetry.temperatureC, state.config.thresholds]
  );

  const humidityStatus = useMemo(
    () => classifyHumidityStatus(telemetry.humidityPercent),
    [telemetry.humidityPercent]
  );

  const temperatureTrend = useMemo(
    () =>
      determineReadingTrend(
        telemetry.temperatureC,
        state.sim.previousTemperatureC,
        0.08
      ),
    [telemetry.temperatureC, state.sim.previousTemperatureC]
  );

  const humidityTrend = useMemo(
    () =>
      determineReadingTrend(
        telemetry.humidityPercent,
        state.sim.previousHumidityPercent,
        0.15
      ),
    [telemetry.humidityPercent, state.sim.previousHumidityPercent]
  );

  const autoControlPhase = useMemo(
    () =>
      determineAutoControlPhase(
        state.operatingMode,
        telemetry.temperatureC,
        telemetry.motorOn,
        state.config.thresholds
      ),
    [
      state.operatingMode,
      telemetry.temperatureC,
      telemetry.motorOn,
      state.config.thresholds,
    ]
  );

  const systemCondition = useMemo(
    () =>
      determineSystemCondition({
        dataSourceMode,
        temperatureStatus,
        availability: telemetry.availability,
      }),
    [dataSourceMode, temperatureStatus, telemetry.availability]
  );

  const value: SimulationContextValue = {
    telemetry,
    providerStatus,
    dataSourceMode,
    operatingMode: state.operatingMode,
    thresholds: state.config.thresholds,
    manualControl: state.manualControl,
    config: state.config,
    isRunning: state.isRunning,
    history: state.sim.history,
    events: state.sim.events,
    fanCycles,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    humidityTrend,
    autoControlPhase,
    systemCondition,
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
    toggleDht11Availability,
    clearDemoFanHistory,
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
