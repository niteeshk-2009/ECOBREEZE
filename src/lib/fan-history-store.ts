import type {
  DailyRuntimePoint,
  FanDateFilterPreset,
  FanHistoryProvider,
  FanHistorySummary,
  FanOperationCycle,
  FanOperationSource,
} from "@/types/history";
import type { OperatingMode } from "@/types/system";

const STORAGE_KEYS: Record<FanOperationSource, string> = {
  demo: "ecobreeze.fanHistory.demo.v1",
  hardware: "ecobreeze.fanHistory.hardware.v1",
};

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export class LocalStorageFanHistoryProvider implements FanHistoryProvider {
  loadCycles(source: FanOperationSource): FanOperationCycle[] {
    if (!isBrowser()) return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS[source]);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      // Enforce strict source isolation
      return parsed.filter(
        (item): item is FanOperationCycle =>
          typeof item === "object" &&
          item !== null &&
          item.source === source &&
          typeof item.id === "string" &&
          typeof item.cycleKey === "string" &&
          typeof item.startedAt === "string"
      );
    } catch {
      return [];
    }
  }

  saveCycles(source: FanOperationSource, cycles: FanOperationCycle[]): void {
    if (!isBrowser()) return;
    try {
      const isolated = cycles.filter((c) => c.source === source);
      window.localStorage.setItem(
        STORAGE_KEYS[source],
        JSON.stringify(isolated)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  clearCycles(source: FanOperationSource): void {
    if (!isBrowser()) return;
    try {
      window.localStorage.removeItem(STORAGE_KEYS[source]);
    } catch {
      // Ignore storage errors
    }
  }
}

export const fanHistoryProvider: FanHistoryProvider =
  new LocalStorageFanHistoryProvider();

/**
 * Creates clearly identified sample records ONLY for Demo Mode when no demo history exists yet.
 * Hardware Mode never calls this and never fabricates records.
 */
export function createDemoSeedCycles(
  now: Date = new Date()
): FanOperationCycle[] {
  const specs: {
    daysAgo: number;
    hourOffset: number;
    durationMinutes: number;
    pwm: number;
    mode: OperatingMode;
    reason: string;
    startTemp: number;
    stopTemp: number;
  }[] = [
    {
      daysAgo: 0,
      hourOffset: 3.5,
      durationMinutes: 18,
      pwm: 75,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 30.4,
      stopTemp: 27.9,
    },
    {
      daysAgo: 0,
      hourOffset: 7.2,
      durationMinutes: 24,
      pwm: 85,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 31.1,
      stopTemp: 28.0,
    },
    {
      daysAgo: 1,
      hourOffset: 5,
      durationMinutes: 32,
      pwm: 80,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 30.8,
      stopTemp: 27.8,
    },
    {
      daysAgo: 1,
      hourOffset: 10,
      durationMinutes: 12,
      pwm: 60,
      mode: "MANUAL",
      reason: "Manual ON command (Simulated)",
      startTemp: 28.9,
      stopTemp: 27.6,
    },
    {
      daysAgo: 2,
      hourOffset: 4,
      durationMinutes: 41,
      pwm: 90,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 31.6,
      stopTemp: 27.9,
    },
    {
      daysAgo: 4,
      hourOffset: 6,
      durationMinutes: 27,
      pwm: 75,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 30.5,
      stopTemp: 28.0,
    },
    {
      daysAgo: 6,
      hourOffset: 3,
      durationMinutes: 35,
      pwm: 85,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 31.2,
      stopTemp: 27.7,
    },
    {
      daysAgo: 9,
      hourOffset: 8,
      durationMinutes: 19,
      pwm: 65,
      mode: "MANUAL",
      reason: "Manual ON command (Simulated)",
      startTemp: 29.2,
      stopTemp: 28.1,
    },
    {
      daysAgo: 13,
      hourOffset: 5,
      durationMinutes: 48,
      pwm: 95,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 32.1,
      stopTemp: 27.9,
    },
    {
      daysAgo: 18,
      hourOffset: 7,
      durationMinutes: 29,
      pwm: 75,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 30.3,
      stopTemp: 28.0,
    },
    {
      daysAgo: 24,
      hourOffset: 4,
      durationMinutes: 36,
      pwm: 80,
      mode: "AUTO",
      reason: "Temperature >= 30.0°C activation threshold (Simulated)",
      startTemp: 30.9,
      stopTemp: 27.8,
    },
  ];

  return specs.map((spec, index) => {
    const startMs =
      now.getTime() -
      spec.daysAgo * 24 * 60 * 60 * 1000 -
      spec.hourOffset * 60 * 60 * 1000;
    const durationSec = spec.durationMinutes * 60;
    const stopMs = startMs + durationSec * 1000;

    return {
      id: `demo-seed-${index + 1}`,
      cycleKey: `demo-seed-${spec.daysAgo}-${spec.hourOffset}`,
      source: "demo",
      status: "completed",
      startedAt: new Date(startMs).toISOString(),
      stoppedAt: new Date(stopMs).toISOString(),
      durationSeconds: durationSec,
      commandedPwmPercent: spec.pwm,
      measuredRpm: null,
      mode: spec.mode,
      activationReason: spec.reason,
      startTempC: spec.startTemp,
      stopTempC: spec.stopTemp,
    };
  });
}

export interface OpenCycleParams {
  source: FanOperationSource;
  cycleKey: string;
  startedAt: string;
  commandedPwmPercent: number;
  mode: OperatingMode;
  activationReason: string;
  startTempC: number | null;
}

/**
 * Opens a new active fan operation cycle while preventing duplicate active or identical records.
 */
export function openFanCycle(
  cycles: FanOperationCycle[],
  params: OpenCycleParams
): FanOperationCycle[] {
  const hasActive = cycles.some(
    (c) => c.source === params.source && c.status === "active"
  );
  if (hasActive) {
    return cycles;
  }

  const alreadyExists = cycles.some((c) => c.cycleKey === params.cycleKey);
  if (alreadyExists) {
    return cycles;
  }

  const newCycle: FanOperationCycle = {
    id: `${params.source}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    cycleKey: params.cycleKey,
    source: params.source,
    status: "active",
    startedAt: params.startedAt,
    stoppedAt: null,
    durationSeconds: null,
    commandedPwmPercent: params.commandedPwmPercent,
    measuredRpm: null,
    mode: params.mode,
    activationReason: params.activationReason,
    startTempC: params.startTempC,
    stopTempC: null,
  };

  return [newCycle, ...cycles].slice(0, 500);
}

export interface CloseCycleParams {
  source: FanOperationSource;
  stoppedAt: string;
  stopTempC: number | null;
}

/**
 * Closes the currently active cycle for the given source and calculates its duration.
 */
export function closeFanCycle(
  cycles: FanOperationCycle[],
  params: CloseCycleParams
): FanOperationCycle[] {
  const activeIndex = cycles.findIndex(
    (c) => c.source === params.source && c.status === "active"
  );
  if (activeIndex === -1) {
    return cycles;
  }

  const target = cycles[activeIndex];
  const startMs = new Date(target.startedAt).getTime();
  const stopMs = new Date(params.stoppedAt).getTime();
  const durationSeconds =
    Number.isFinite(startMs) && Number.isFinite(stopMs)
      ? Math.max(1, Math.round((stopMs - startMs) / 1000))
      : 0;

  const updated: FanOperationCycle = {
    ...target,
    status: "completed",
    stoppedAt: params.stoppedAt,
    durationSeconds,
    stopTempC: params.stopTempC,
  };

  return cycles.map((c, idx) => (idx === activeIndex ? updated : c));
}

export function updateActiveCycleCommand(
  cycles: FanOperationCycle[],
  source: FanOperationSource,
  commandedPwmPercent: number,
  mode: OperatingMode
): FanOperationCycle[] {
  const activeIndex = cycles.findIndex(
    (c) => c.source === source && c.status === "active"
  );
  if (activeIndex === -1) return cycles;

  const current = cycles[activeIndex];
  if (
    current.commandedPwmPercent === commandedPwmPercent &&
    current.mode === mode
  ) {
    return cycles;
  }

  return cycles.map((c, idx) =>
    idx === activeIndex
      ? { ...c, commandedPwmPercent, mode }
      : c
  );
}

export function getCycleDurationSeconds(
  cycle: FanOperationCycle,
  nowMs: number = Date.now()
): number {
  if (cycle.status === "completed" && cycle.durationSeconds !== null) {
    return cycle.durationSeconds;
  }
  const startMs = new Date(cycle.startedAt).getTime();
  if (!Number.isFinite(startMs)) return 0;
  return Math.max(0, Math.round((nowMs - startMs) / 1000));
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, "0")}m ${seconds
      .toString()
      .padStart(2, "0")}s`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  }
  return `${seconds}s`;
}

export function getDateBounds(
  preset: FanDateFilterPreset,
  customStart: string,
  customEnd: string,
  now: Date = new Date()
): { startMs: number; endMs: number } {
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  if (preset === "today") {
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    return { startMs: startOfToday.getTime(), endMs: endOfToday.getTime() };
  }

  if (preset === "7d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: endOfToday.getTime() };
  }

  if (preset === "30d") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: endOfToday.getTime() };
  }

  // Custom Range
  const parsedStart = customStart
    ? new Date(`${customStart}T00:00:00`).getTime()
    : 0;
  const parsedEnd = customEnd
    ? new Date(`${customEnd}T23:59:59.999`).getTime()
    : endOfToday.getTime();

  return {
    startMs: Number.isFinite(parsedStart) ? parsedStart : 0,
    endMs: Number.isFinite(parsedEnd) ? parsedEnd : endOfToday.getTime(),
  };
}

export function filterCyclesByDateRange(
  cycles: FanOperationCycle[],
  preset: FanDateFilterPreset,
  customStart: string,
  customEnd: string,
  now: Date = new Date()
): FanOperationCycle[] {
  const { startMs, endMs } = getDateBounds(preset, customStart, customEnd, now);
  return cycles.filter((c) => {
    const t = new Date(c.startedAt).getTime();
    return Number.isFinite(t) && t >= startMs && t <= endMs;
  });
}

export function computeFanHistorySummary(
  cycles: FanOperationCycle[],
  nowMs: number = Date.now()
): FanHistorySummary {
  if (cycles.length === 0) {
    return {
      totalRuntimeSeconds: 0,
      cycleCount: 0,
      completedCount: 0,
      activeCount: 0,
      averageRuntimeSeconds: 0,
      averageCommandedPwm: 0,
    };
  }

  let totalRuntimeSeconds = 0;
  let completedRuntimeSeconds = 0;
  let completedCount = 0;
  let activeCount = 0;
  let pwmSum = 0;

  for (const cycle of cycles) {
    const dur = getCycleDurationSeconds(cycle, nowMs);
    totalRuntimeSeconds += dur;
    pwmSum += cycle.commandedPwmPercent;

    if (cycle.status === "completed") {
      completedCount += 1;
      completedRuntimeSeconds += dur;
    } else {
      activeCount += 1;
    }
  }

  const averageRuntimeSeconds =
    completedCount > 0
      ? Math.round(completedRuntimeSeconds / completedCount)
      : Math.round(totalRuntimeSeconds / cycles.length);

  const averageCommandedPwm = Math.round(pwmSum / cycles.length);

  return {
    totalRuntimeSeconds,
    cycleCount: cycles.length,
    completedCount,
    activeCount,
    averageRuntimeSeconds,
    averageCommandedPwm,
  };
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function buildDailyRuntimeSeries(
  cycles: FanOperationCycle[],
  preset: FanDateFilterPreset,
  customStart: string,
  customEnd: string,
  now: Date = new Date(),
  nowMs: number = Date.now()
): DailyRuntimePoint[] {
  const { startMs, endMs } = getDateBounds(preset, customStart, customEnd, now);

  const buckets = new Map<string, { seconds: number; cycles: number; label: string }>();

  // Pre-populate continuous day buckets up to 31 days for clean chart axis
  const startDate = new Date(startMs);
  startDate.setHours(0, 0, 0, 0);
  const endDate = new Date(endMs);
  endDate.setHours(0, 0, 0, 0);

  const dayCount = Math.min(
    35,
    Math.max(
      1,
      Math.round((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1
    )
  );

  for (let i = 0; i < dayCount; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    const key = toLocalDateKey(d);
    buckets.set(key, {
      seconds: 0,
      cycles: 0,
      label: d.toLocaleDateString([], { month: "short", day: "numeric" }),
    });
  }

  for (const cycle of cycles) {
    const start = new Date(cycle.startedAt);
    if (Number.isNaN(start.getTime())) continue;
    const key = toLocalDateKey(start);
    const existing = buckets.get(key);
    const dur = getCycleDurationSeconds(cycle, nowMs);

    if (existing) {
      existing.seconds += dur;
      existing.cycles += 1;
    } else {
      buckets.set(key, {
        seconds: dur,
        cycles: 1,
        label: start.toLocaleDateString([], { month: "short", day: "numeric" }),
      });
    }
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, data]) => ({
      dateKey,
      label: data.label,
      runtimeMinutes: Math.round((data.seconds / 60) * 10) / 10,
      cycles: data.cycles,
    }));
}

function escapeCsvCell(value: string | number | null): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFanHistoryCsv(
  cycles: FanOperationCycle[],
  nowMs: number = Date.now()
): string {
  const headers = [
    "Cycle ID",
    "Data Source",
    "Status",
    "Start Time",
    "Stop Time",
    "Duration (s)",
    "Operating Mode",
    "Commanded PWM (%)",
    "Measured RPM",
    "Activation Reason",
    "Start Temp (C)",
    "Stop Temp (C)",
  ];

  const rows = cycles.map((c) => [
    c.id,
    c.source === "demo" ? "DEMO (Simulated)" : "HARDWARE (ESP32-S2)",
    c.status === "active" ? "Active" : "Completed",
    c.startedAt,
    c.stoppedAt ?? "",
    getCycleDurationSeconds(c, nowMs),
    c.mode,
    c.commandedPwmPercent,
    c.measuredRpm ?? "N/A (No RPM sensor)",
    c.activationReason,
    c.startTempC !== null ? c.startTempC.toFixed(1) : "",
    c.stopTempC !== null ? c.stopTempC.toFixed(1) : "",
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
}
