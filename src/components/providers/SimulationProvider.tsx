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
  DeviceHealthStatus,
  DiscoveryRejectionNotice,
  EcoBreezeCommandInput,
  HardwareBackendSnapshot,
  HardwareConnectionState,
  HardwareLockSummary,
  VerifiedEcoBreezeDevice,
} from "@/types/protocol";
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

const EMPTY_HARDWARE_LOCK: HardwareLockSummary = {
  locked: false,
  deviceId: null,
  ownerSessionMasked: null,
  ownedByCurrentSession: false,
  acquiredAt: null,
  expiresAt: null,
};

const INITIAL_HARDWARE_SNAPSHOT: HardwareBackendSnapshot = {
  connectionState: "disconnected",
  transport: null,
  connectedDevice: null,
  verifiedDevices: [],
  rejectedNotices: [],
  lock: EMPTY_HARDWARE_LOCK,
  latestTelemetry: null,
  telemetryStale: false,
  deviceHealth: null,
  uptimeSeconds: null,
  lastCommunicationAt: null,
  errorMessage: null,
  history: [],
  events: [],
  fanCycles: [],
  cloudMqttConfigured: false,
};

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
  hardwareConnectionState: HardwareConnectionState;
  isHardwareConnected: boolean;
  isTelemetryStale: boolean;
  deviceHealth: DeviceHealthStatus | null;
  connectedDevice: VerifiedEcoBreezeDevice | null;
  verifiedDevices: VerifiedEcoBreezeDevice[];
  rejectedNotices: DiscoveryRejectionNotice[];
  hardwareLock: HardwareLockSummary;
  lastCommunicationAt: string | null;
  hardwareError: string | null;
  hardwareCommandPending: boolean;
  hardwareCommandError: string | null;
  cloudMqttConfigured: boolean;
  isWifiModalOpen: boolean;
  openWifiModal: () => void;
  closeWifiModal: () => void;
  discoverHardware: (manualAddress?: string) => Promise<void>;
  connectHardware: (params: {
    deviceId: string;
    address?: string;
    authSecret?: string;
  }) => Promise<boolean>;
  disconnectHardware: (deviceId?: string) => Promise<void>;
  reconnectHardware: (deviceId?: string) => Promise<boolean>;
  forgetHardwareDevice: (deviceId: string) => Promise<void>;
  clearHardwareCommandError: () => void;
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

  const [hardwareSnapshot, setHardwareSnapshot] =
    useState<HardwareBackendSnapshot>(INITIAL_HARDWARE_SNAPSHOT);
  const [localHardwareConnectionOverride, setLocalHardwareConnectionOverride] =
    useState<HardwareConnectionState | null>(null);
  const [hardwareCommandPending, setHardwareCommandPending] = useState(false);
  const [hardwareCommandError, setHardwareCommandError] = useState<
    string | null
  >(null);
  const [isWifiModalOpen, setIsWifiModalOpen] = useState(false);

  // Sync hardware cycles into isolated client backup whenever backend pushes updates
  useEffect(() => {
    if (!state.hydrated) return;
    if (hardwareSnapshot.fanCycles.length > 0) {
      fanHistoryProvider.saveCycles("hardware", hardwareSnapshot.fanCycles);
    }
  }, [hardwareSnapshot.fanCycles, state.hydrated]);

  // Subscribe to backend hardware SSE stream after client hydration
  useEffect(() => {
    if (!state.hydrated) return;
    let cancelled = false;

    void fetch("/api/hardware/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HardwareBackendSnapshot | null) => {
        if (!cancelled && data) {
          setHardwareSnapshot(data);
        }
      })
      .catch(() => undefined);

    const es = new EventSource("/api/hardware/events");
    const onSnapshot = (event: MessageEvent<string>) => {
      if (cancelled) return;
      try {
        const parsed = JSON.parse(event.data) as HardwareBackendSnapshot;
        setHardwareSnapshot(parsed);
      } catch {
        // Ignore malformed SSE payload
      }
    };
    es.addEventListener("snapshot", onSnapshot);

    return () => {
      cancelled = true;
      es.removeEventListener("snapshot", onSnapshot);
      es.close();
    };
  }, [state.hydrated]);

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

  const effectiveHardwareState: HardwareConnectionState =
    localHardwareConnectionOverride ?? hardwareSnapshot.connectionState;

  const isHardwareConnected =
    !state.config.demoSimulationEnabled &&
    effectiveHardwareState === "connected";

  const dataSourceMode: DataSourceMode = state.config.demoSimulationEnabled
    ? "demo"
    : "hardware";

  const connectedDevice = hardwareSnapshot.connectedDevice;

  const activeOperatingMode: OperatingMode =
    dataSourceMode === "hardware" && connectedDevice
      ? (hardwareSnapshot.latestTelemetry?.operatingMode ??
        connectedDevice.operatingState.operatingMode)
      : state.operatingMode;

  const activeThresholds: ThresholdConfig = useMemo(
    () =>
      dataSourceMode === "hardware" && connectedDevice
        ? {
            activationTempC: connectedDevice.operatingState.activationTempC,
            deactivationTempC: connectedDevice.operatingState.deactivationTempC,
          }
        : state.config.thresholds,
    [dataSourceMode, connectedDevice, state.config.thresholds]
  );

  const activeManualControl: ManualControlState = useMemo(
    () =>
      dataSourceMode === "hardware" && connectedDevice
        ? {
            motorOn:
              hardwareSnapshot.latestTelemetry?.motorOn ??
              connectedDevice.operatingState.motorOn,
            pwmPercent:
              hardwareSnapshot.latestTelemetry?.commandedPwmPercent ??
              connectedDevice.operatingState.commandedPwmPercent,
          }
        : state.manualControl,
    [
      dataSourceMode,
      connectedDevice,
      hardwareSnapshot.latestTelemetry,
      state.manualControl,
    ]
  );

  const provider = useMemo(() => {
    if (dataSourceMode === "demo") {
      return new MockTelemetryProvider(state.sim, state.operatingMode);
    }
    return new Esp32HardwareProviderStub(activeOperatingMode);
  }, [dataSourceMode, state.sim, state.operatingMode, activeOperatingMode]);

  const telemetry: TelemetryReading = useMemo(() => {
    if (dataSourceMode === "demo") {
      return provider.getLatestReading();
    }
    if (
      (effectiveHardwareState === "connected" ||
        effectiveHardwareState === "reconnecting") &&
      hardwareSnapshot.latestTelemetry
    ) {
      return hardwareSnapshot.latestTelemetry;
    }
    return provider.getLatestReading();
  }, [
    dataSourceMode,
    provider,
    effectiveHardwareState,
    hardwareSnapshot.latestTelemetry,
  ]);

  const providerStatus: HardwareProviderStatus = useMemo(() => {
    if (dataSourceMode === "demo") {
      return provider.status;
    }
    const statusLabels: Record<HardwareConnectionState, string> = {
      disconnected: "Disconnected",
      discovering: "Discovering...",
      connecting: "Connecting...",
      connected: connectedDevice ? `Connected (${connectedDevice.deviceName})` : "Connected",
      reconnecting: "Reconnecting...",
      error: "Connection Error",
    };
    return {
      mode: "hardware",
      connectionStatus: effectiveHardwareState,
      controllerName: connectedDevice?.deviceName ?? "ESP32-S2 Development Board",
      statusLabel: statusLabels[effectiveHardwareState],
    };
  }, [dataSourceMode, provider.status, effectiveHardwareState, connectedDevice]);

  const history = useMemo(
    () =>
      dataSourceMode === "demo"
        ? state.sim.history
        : hardwareSnapshot.history,
    [dataSourceMode, state.sim.history, hardwareSnapshot.history]
  );

  const events = useMemo(
    () =>
      dataSourceMode === "demo"
        ? state.sim.events
        : hardwareSnapshot.events,
    [dataSourceMode, state.sim.events, hardwareSnapshot.events]
  );

  const fanCycles = useMemo(() => {
    if (dataSourceMode === "demo") {
      return state.demoCycles;
    }
    return hardwareSnapshot.fanCycles.length > 0
      ? hardwareSnapshot.fanCycles
      : state.hardwareCycles;
  }, [
    dataSourceMode,
    state.demoCycles,
    state.hardwareCycles,
    hardwareSnapshot.fanCycles,
  ]);

  const openWifiModal = useCallback(() => setIsWifiModalOpen(true), []);
  const closeWifiModal = useCallback(() => setIsWifiModalOpen(false), []);
  const clearHardwareCommandError = useCallback(
    () => setHardwareCommandError(null),
    []
  );

  const discoverHardware = useCallback(async (manualAddress?: string) => {
    setLocalHardwareConnectionOverride("discovering");
    setHardwareCommandError(null);
    try {
      const res = await fetch("/api/hardware/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          manualAddress ? { manualAddress: manualAddress.trim() } : {}
        ),
      });
      const data = (await res.json()) as HardwareBackendSnapshot;
      setHardwareSnapshot(data);
    } catch (err) {
      setHardwareCommandError(
        err instanceof Error ? err.message : "Wi-Fi discovery failed."
      );
    } finally {
      setLocalHardwareConnectionOverride(null);
    }
  }, []);

  const connectHardware = useCallback(
    async (params: {
      deviceId: string;
      address?: string;
      authSecret?: string;
    }): Promise<boolean> => {
      setLocalHardwareConnectionOverride("connecting");
      setHardwareCommandError(null);
      try {
        const res = await fetch("/api/hardware/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        });
        const body = (await res.json()) as HardwareBackendSnapshot & {
          error?: string;
          snapshot?: HardwareBackendSnapshot;
        };
        if (!res.ok) {
          if (body.snapshot) {
            setHardwareSnapshot(body.snapshot);
          }
          setHardwareCommandError(
            body.error ?? "Failed to connect ECOBREEZE hardware."
          );
          return false;
        }
        // Hardware takes priority and automatically disables Demo Mode
        dispatch({ type: "SET_DEMO_ENABLED", enabled: false, now: new Date() });
        setHardwareSnapshot(body);
        return true;
      } catch (err) {
        setHardwareCommandError(
          err instanceof Error ? err.message : "Failed to connect hardware."
        );
        return false;
      } finally {
        setLocalHardwareConnectionOverride(null);
      }
    },
    []
  );

  const disconnectHardware = useCallback(async (deviceId?: string) => {
    setHardwareCommandError(null);
    try {
      const res = await fetch("/api/hardware/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(deviceId ? { deviceId } : {}),
      });
      const body = (await res.json()) as HardwareBackendSnapshot & {
        error?: string;
      };
      if (!res.ok) {
        setHardwareCommandError(
          body.error ?? "Failed to disconnect ECOBREEZE hardware."
        );
        return;
      }
      // Important: disconnecting hardware NEVER auto-enables Demo Mode
      setHardwareSnapshot(body);
    } catch (err) {
      setHardwareCommandError(
        err instanceof Error ? err.message : "Failed to disconnect hardware."
      );
    }
  }, []);

  const reconnectHardware = useCallback(
    async (deviceId?: string): Promise<boolean> => {
      setLocalHardwareConnectionOverride("reconnecting");
      setHardwareCommandError(null);
      try {
        const res = await fetch("/api/hardware/reconnect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(deviceId ? { deviceId } : {}),
        });
        const body = (await res.json()) as HardwareBackendSnapshot & {
          error?: string;
          snapshot?: HardwareBackendSnapshot;
        };
        if (!res.ok) {
          if (body.snapshot) setHardwareSnapshot(body.snapshot);
          setHardwareCommandError(body.error ?? "Reconnection failed.");
          return false;
        }
        dispatch({ type: "SET_DEMO_ENABLED", enabled: false, now: new Date() });
        setHardwareSnapshot(body);
        return true;
      } catch (err) {
        setHardwareCommandError(
          err instanceof Error ? err.message : "Reconnection failed."
        );
        return false;
      } finally {
        setLocalHardwareConnectionOverride(null);
      }
    },
    []
  );

  const forgetHardwareDevice = useCallback(async (deviceId: string) => {
    setHardwareCommandError(null);
    try {
      const res = await fetch("/api/hardware/device/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId }),
      });
      const body = (await res.json()) as HardwareBackendSnapshot & {
        error?: string;
      };
      if (!res.ok) {
        setHardwareCommandError(body.error ?? "Failed to remove device.");
        return;
      }
      setHardwareSnapshot(body);
    } catch (err) {
      setHardwareCommandError(
        err instanceof Error ? err.message : "Failed to remove device."
      );
    }
  }, []);

  const dispatchHardwareCommand = useCallback(
    async (command: EcoBreezeCommandInput): Promise<boolean> => {
      if (!connectedDevice) {
        setHardwareCommandError("No connected ECOBREEZE hardware device.");
        return false;
      }
      setHardwareCommandPending(true);
      setHardwareCommandError(null);
      try {
        const res = await fetch("/api/hardware/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceId: connectedDevice.deviceId,
            command,
          }),
        });
        const body = (await res.json()) as {
          snapshot?: HardwareBackendSnapshot;
          error?: string;
        };
        if (body.snapshot) {
          setHardwareSnapshot(body.snapshot);
        }
        if (!res.ok) {
          setHardwareCommandError(
            body.error ?? "ESP32 command execution failed."
          );
          return false;
        }
        return true;
      } catch (err) {
        setHardwareCommandError(
          err instanceof Error ? err.message : "Hardware command network error."
        );
        return false;
      } finally {
        setHardwareCommandPending(false);
      }
    },
    [connectedDevice]
  );

  const pauseSimulation = useCallback(() => dispatch({ type: "PAUSE" }), []);
  const resumeSimulation = useCallback(() => dispatch({ type: "RESUME" }), []);
  const resetSimulation = useCallback(
    () => dispatch({ type: "RESET_SIM", now: new Date() }),
    []
  );

  const setOperatingMode = useCallback(
    (mode: OperatingMode) => {
      if (dataSourceMode === "hardware") {
        if (!isHardwareConnected) return;
        void dispatchHardwareCommand({
          type: "mode_command",
          operatingMode: mode,
        });
        return;
      }
      dispatch({ type: "SET_OPERATING_MODE", mode, now: new Date() });
    },
    [dataSourceMode, isHardwareConnected, dispatchHardwareCommand]
  );

  const setManualMotorOn = useCallback(
    (on: boolean) => {
      if (dataSourceMode === "hardware") {
        if (!isHardwareConnected) return;
        void dispatchHardwareCommand({
          type: "fan_power",
          motorOn: on,
        });
        return;
      }
      dispatch({ type: "SET_MANUAL_ON", on, now: new Date() });
    },
    [dataSourceMode, isHardwareConnected, dispatchHardwareCommand]
  );

  const setManualPwm = useCallback(
    (pwmPercent: number) => {
      if (dataSourceMode === "hardware") {
        if (!isHardwareConnected) return;
        void dispatchHardwareCommand({
          type: "pwm_command",
          commandedPwmPercent: Math.max(0, Math.min(100, Math.round(pwmPercent))),
        });
        return;
      }
      dispatch({ type: "SET_MANUAL_PWM", pwmPercent, now: new Date() });
    },
    [dataSourceMode, isHardwareConnected, dispatchHardwareCommand]
  );

  const applyThresholds = useCallback(
    (next: ThresholdConfig): ThresholdValidationResult => {
      const validation = validateThresholds(next);
      if (!validation.valid) {
        return validation;
      }
      if (dataSourceMode === "hardware") {
        if (!isHardwareConnected) {
          return {
            valid: false,
            error: "Connect an ECOBREEZE ESP32 device to update hardware thresholds.",
          };
        }
        void dispatchHardwareCommand({
          type: "threshold_update",
          activationTempC: next.activationTempC,
          deactivationTempC: next.deactivationTempC,
        });
        return { valid: true };
      }
      dispatch({
        type: "APPLY_THRESHOLDS",
        thresholds: next,
        now: new Date(),
      });
      return { valid: true };
    },
    [dataSourceMode, isHardwareConnected, dispatchHardwareCommand]
  );

  const resetThresholds = useCallback(() => {
    applyThresholds(DEFAULT_THRESHOLDS);
  }, [applyThresholds]);

  const setDefaultOperatingMode = useCallback((mode: OperatingMode) => {
    dispatch({ type: "SET_DEFAULT_MODE", mode });
  }, []);

  const setDemoSimulationEnabled = useCallback(
    (enabled: boolean) => {
      if (enabled && hardwareSnapshot.lock.locked) {
        setHardwareCommandError(
          "Hardware Mode is currently active. Disconnect the ESP32 device before enabling Demo Mode."
        );
        return;
      }
      setHardwareCommandError(null);
      dispatch({ type: "SET_DEMO_ENABLED", enabled, now: new Date() });
    },
    [hardwareSnapshot.lock.locked]
  );

  const toggleDht11Availability = useCallback(() => {
    dispatch({ type: "TOGGLE_DHT11", now: new Date() });
  }, []);

  const clearDemoFanHistory = useCallback(() => {
    dispatch({ type: "CLEAR_DEMO_HISTORY", now: new Date() });
  }, []);

  const temperatureStatus = useMemo(
    () =>
      classifyTemperatureStatus(telemetry.temperatureC, activeThresholds),
    [telemetry.temperatureC, activeThresholds]
  );

  const humidityStatus = useMemo(
    () => classifyHumidityStatus(telemetry.humidityPercent),
    [telemetry.humidityPercent]
  );

  const hardwarePrevPoint =
    dataSourceMode === "hardware" && history.length >= 2
      ? history[history.length - 2]
      : null;

  const temperatureTrend = useMemo(
    () =>
      determineReadingTrend(
        telemetry.temperatureC,
        dataSourceMode === "demo"
          ? state.sim.previousTemperatureC
          : hardwarePrevPoint?.temperatureC ?? null,
        0.08
      ),
    [
      telemetry.temperatureC,
      dataSourceMode,
      state.sim.previousTemperatureC,
      hardwarePrevPoint,
    ]
  );

  const humidityTrend = useMemo(
    () =>
      determineReadingTrend(
        telemetry.humidityPercent,
        dataSourceMode === "demo"
          ? state.sim.previousHumidityPercent
          : hardwarePrevPoint?.humidityPercent ?? null,
        0.15
      ),
    [
      telemetry.humidityPercent,
      dataSourceMode,
      state.sim.previousHumidityPercent,
      hardwarePrevPoint,
    ]
  );

  const autoControlPhase = useMemo(
    () =>
      determineAutoControlPhase(
        activeOperatingMode,
        telemetry.temperatureC,
        telemetry.motorOn,
        activeThresholds
      ),
    [
      activeOperatingMode,
      telemetry.temperatureC,
      telemetry.motorOn,
      activeThresholds,
    ]
  );

  const systemCondition = useMemo(
    () =>
      determineSystemCondition({
        dataSourceMode,
        temperatureStatus,
        availability: telemetry.availability,
        hardwareConnected: isHardwareConnected,
        telemetryStale:
          dataSourceMode === "hardware" && hardwareSnapshot.telemetryStale,
      }),
    [
      dataSourceMode,
      temperatureStatus,
      telemetry.availability,
      isHardwareConnected,
      hardwareSnapshot.telemetryStale,
    ]
  );

  const value: SimulationContextValue = {
    telemetry,
    providerStatus,
    dataSourceMode,
    operatingMode: activeOperatingMode,
    thresholds: activeThresholds,
    manualControl: activeManualControl,
    config: state.config,
    isRunning: state.isRunning,
    history,
    events,
    fanCycles,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    humidityTrend,
    autoControlPhase,
    systemCondition,
    hardwareConnectionState: effectiveHardwareState,
    isHardwareConnected,
    isTelemetryStale:
      dataSourceMode === "hardware" && hardwareSnapshot.telemetryStale,
    deviceHealth: hardwareSnapshot.deviceHealth,
    connectedDevice,
    verifiedDevices: hardwareSnapshot.verifiedDevices,
    rejectedNotices: hardwareSnapshot.rejectedNotices,
    hardwareLock: hardwareSnapshot.lock,
    lastCommunicationAt: hardwareSnapshot.lastCommunicationAt,
    hardwareError: hardwareSnapshot.errorMessage,
    hardwareCommandPending,
    hardwareCommandError,
    cloudMqttConfigured: hardwareSnapshot.cloudMqttConfigured,
    isWifiModalOpen,
    openWifiModal,
    closeWifiModal,
    discoverHardware,
    connectHardware,
    disconnectHardware,
    reconnectHardware,
    forgetHardwareDevice,
    clearHardwareCommandError,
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
