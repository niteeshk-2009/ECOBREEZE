import type { OperatingMode } from "./system";

export type FanOperationStatus = "active" | "completed";

export type FanOperationSource = "demo" | "hardware";

export type FanDateFilterPreset = "today" | "7d" | "30d" | "custom";

/**
 * Single fan ON/OFF operating cycle record.
 * Note: commandedPwmPercent represents the commanded L298N control signal.
 * measuredRpm is stored separately and remains null until RPM feedback hardware exists.
 */
export interface FanOperationCycle {
  id: string;
  cycleKey: string;
  source: FanOperationSource;
  status: FanOperationStatus;
  startedAt: string;
  stoppedAt: string | null;
  durationSeconds: number | null;
  commandedPwmPercent: number;
  measuredRpm: number | null;
  mode: OperatingMode;
  activationReason: string;
  startTempC: number | null;
  stopTempC: number | null;
}

export interface FanHistorySummary {
  totalRuntimeSeconds: number;
  cycleCount: number;
  completedCount: number;
  activeCount: number;
  averageRuntimeSeconds: number;
  averageCommandedPwm: number;
}

export interface DailyRuntimePoint {
  dateKey: string;
  label: string;
  runtimeMinutes: number;
  cycles: number;
}

/**
 * Persistence abstraction ready for future ESP32-S2 backend database integration.
 */
export interface FanHistoryProvider {
  loadCycles(source: FanOperationSource): FanOperationCycle[];
  saveCycles(source: FanOperationSource, cycles: FanOperationCycle[]): void;
  clearCycles(source: FanOperationSource): void;
}
