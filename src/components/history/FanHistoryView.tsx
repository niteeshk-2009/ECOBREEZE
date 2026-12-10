"use client";

import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Clock,
  Download,
  Gauge,
  History,
  RotateCcw,
  Search,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useMemo, useState } from "react";
import { DailyRuntimeChart } from "@/components/history/DailyRuntimeChart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useSimulation } from "@/hooks/useSimulation";
import {
  buildDailyRuntimeSeries,
  buildFanHistoryCsv,
  computeFanHistorySummary,
  filterCyclesByDateRange,
  formatDuration,
  getCycleDurationSeconds,
} from "@/lib/fan-history-store";
import { cn, formatDateTime } from "@/lib/utils";
import type {
  FanDateFilterPreset,
  FanOperationCycle,
} from "@/types/history";

type SortKey =
  | "status"
  | "startedAt"
  | "stoppedAt"
  | "duration"
  | "mode"
  | "commandedPwmPercent"
  | "startTempC"
  | "stopTempC";

type SortDirection = "asc" | "desc";

const DATE_PRESETS: { value: FanDateFilterPreset; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "7d", label: "7 Days" },
  { value: "30d", label: "30 Days" },
  { value: "custom", label: "Custom Range" },
];

export function FanHistoryView() {
  const {
    fanCycles,
    dataSourceMode,
    isHardwareConnected,
    connectedDevice,
    clearDemoFanHistory,
  } = useSimulation();

  const [preset, setPreset] = useState<FanDateFilterPreset>("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("startedAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [nowMs, setNowMs] = useState<number | null>(null);

  const searchId = useId();
  const startInputId = useId();
  const endInputId = useId();

  const hasActiveCycle = useMemo(
    () => fanCycles.some((c) => c.status === "active"),
    [fanCycles]
  );

  // Sync reference clock once mounted and tick every second while an active session is running
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const now = new Date();
      setNowMs(now.getTime());
      setCustomStart((prev) => {
        if (prev) return prev;
        const weekAgo = new Date(now);
        weekAgo.setDate(weekAgo.getDate() - 6);
        return weekAgo.toISOString().slice(0, 10);
      });
      setCustomEnd((prev) => prev || now.toISOString().slice(0, 10));
    });

    if (!hasActiveCycle) {
      return () => window.cancelAnimationFrame(rafId);
    }

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(timer);
    };
  }, [hasActiveCycle]);

  const effectiveNowMs = nowMs ?? 0;
  const referenceDate = useMemo(
    () => (nowMs !== null ? new Date(nowMs) : new Date("2026-12-08T09:30:00.000Z")),
    [nowMs]
  );

  const dateFilteredCycles = useMemo(
    () =>
      filterCyclesByDateRange(
        fanCycles,
        preset,
        customStart,
        customEnd,
        referenceDate
      ),
    [fanCycles, preset, customStart, customEnd, referenceDate]
  );

  const summary = useMemo(
    () =>
      computeFanHistorySummary(
        dateFilteredCycles,
        effectiveNowMs || referenceDate.getTime()
      ),
    [dateFilteredCycles, effectiveNowMs, referenceDate]
  );

  const dailySeries = useMemo(
    () =>
      buildDailyRuntimeSeries(
        dateFilteredCycles,
        preset,
        customStart,
        customEnd,
        referenceDate,
        effectiveNowMs || referenceDate.getTime()
      ),
    [
      dateFilteredCycles,
      preset,
      customStart,
      customEnd,
      referenceDate,
      effectiveNowMs,
    ]
  );

  const visibleCycles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const searched = q
      ? dateFilteredCycles.filter((c) => {
          const hay = [
            c.activationReason,
            c.mode,
            c.status,
            formatDateTime(c.startedAt),
            c.stoppedAt ? formatDateTime(c.stoppedAt) : "active in progress",
          ]
            .join(" ")
            .toLowerCase();
          return hay.includes(q);
        })
      : dateFilteredCycles;

    const refMs = effectiveNowMs || referenceDate.getTime();

    return [...searched].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "status":
          cmp = a.status.localeCompare(b.status);
          break;
        case "startedAt":
          cmp =
            new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime();
          break;
        case "stoppedAt": {
          const aTime = a.stoppedAt
            ? new Date(a.stoppedAt).getTime()
            : Number.MAX_SAFE_INTEGER;
          const bTime = b.stoppedAt
            ? new Date(b.stoppedAt).getTime()
            : Number.MAX_SAFE_INTEGER;
          cmp = aTime - bTime;
          break;
        }
        case "duration":
          cmp =
            getCycleDurationSeconds(a, refMs) -
            getCycleDurationSeconds(b, refMs);
          break;
        case "mode":
          cmp = a.mode.localeCompare(b.mode);
          break;
        case "commandedPwmPercent":
          cmp = a.commandedPwmPercent - b.commandedPwmPercent;
          break;
        case "startTempC":
          cmp = (a.startTempC ?? -999) - (b.startTempC ?? -999);
          break;
        case "stopTempC":
          cmp = (a.stopTempC ?? -999) - (b.stopTempC ?? -999);
          break;
      }
      return sortDirection === "asc" ? cmp : -cmp;
    });
  }, [
    dateFilteredCycles,
    searchQuery,
    sortKey,
    sortDirection,
    effectiveNowMs,
    referenceDate,
  ]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDirection(key === "startedAt" ? "desc" : "asc");
    }
  };

  const handleExportCsv = () => {
    const csv = buildFanHistoryCsv(
      visibleCycles,
      effectiveNowMs || Date.now()
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ecobreeze-fan-history-${dataSourceMode}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown aria-hidden="true" className="h-3 w-3 opacity-50" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp aria-hidden="true" className="h-3 w-3 text-accent" />
    ) : (
      <ArrowDown aria-hidden="true" className="h-3 w-3 text-accent" />
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Heading & Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Fan History
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Chronological log of fan ON/OFF cycles, operating durations, and
            commanded PWM signals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge
            variant={
              dataSourceMode === "demo"
                ? "info"
                : isHardwareConnected
                  ? "normal"
                  : "inactive"
            }
          >
            {dataSourceMode === "demo"
              ? "Demo Mode (Simulated Records)"
              : isHardwareConnected
                ? `Hardware Mode (${connectedDevice?.deviceName ?? "ESP32-S2"})`
                : "Hardware Mode (Disconnected)"}
          </Badge>

          {dataSourceMode === "demo" && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearDemoFanHistory}
              title="Reset simulated demo cycles"
            >
              <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Reset Demo Log</span>
            </Button>
          )}

          <Button
            variant="default"
            size="sm"
            disabled={visibleCycles.length === 0}
            onClick={handleExportCsv}
          >
            <Download aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Hardware Mode Notice when Disconnected */}
      {dataSourceMode === "hardware" && !isHardwareConnected && (
        <div className="flex flex-col justify-between gap-3 rounded-[18px] border border-line bg-card-secondary px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <WifiOff
              aria-hidden="true"
              className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
            />
            <p className="text-xs text-ink-muted">
              <strong className="font-semibold text-ink">
                HARDWARE DISCONNECTED:
              </strong>{" "}
              Displaying actual ESP32-S2 cycle records only. No simulated demo
              cycles are mixed into Hardware Mode.
            </p>
          </div>
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="shrink-0 self-start sm:self-center"
          >
            <Link href="/settings">Enable Demo Mode</Link>
          </Button>
        </div>
      )}

      {/* Date Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-ink-muted">
              Date Range
            </span>
            <div
              className="inline-flex flex-wrap rounded-xl border border-line bg-card-secondary p-0.5"
              role="group"
              aria-label="Date range filter"
            >
              {DATE_PRESETS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setPreset(item.value)}
                  aria-pressed={preset === item.value}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    preset === item.value
                      ? "bg-nav-active text-white shadow-[0_2px_8px_rgba(21,159,239,0.28)]"
                      : "text-ink-muted hover:bg-hover hover:text-ink"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {preset === "custom" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor={startInputId}>From Date</Label>
                <Input
                  id={startInputId}
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={endInputId}>To Date</Label>
                <Input
                  id={endInputId}
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <section aria-label="Fan history summary metrics">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">
                  Total Runtime
                </span>
                <Clock
                  aria-hidden="true"
                  className="h-4 w-4 text-accent"
                />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {formatDuration(summary.totalRuntimeSeconds)}
              </p>
              <p className="mt-1.5 text-xs text-ink-muted">
                Across selected period
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">
                  ON Cycles
                </span>
                <History
                  aria-hidden="true"
                  className="h-4 w-4 text-accent"
                />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {summary.cycleCount}
              </p>
              <p className="mt-1.5 text-xs text-ink-muted tabular-nums">
                {summary.activeCount > 0
                  ? `${summary.activeCount} active · ${summary.completedCount} completed`
                  : `${summary.completedCount} completed`}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">
                  Average Runtime
                </span>
                <Activity
                  aria-hidden="true"
                  className="h-4 w-4 text-accent-secondary"
                />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {summary.cycleCount > 0
                  ? formatDuration(summary.averageRuntimeSeconds)
                  : "0s"}
              </p>
              <p className="mt-1.5 text-xs text-ink-muted">
                Per completed ON/OFF cycle
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">
                  Avg Commanded PWM
                </span>
                <Gauge
                  aria-hidden="true"
                  className="h-4 w-4 text-accent-secondary"
                />
              </div>
              <p className="mt-3 text-2xl font-semibold tracking-tight text-ink tabular-nums">
                {summary.cycleCount > 0
                  ? `${summary.averageCommandedPwm}%`
                  : "--%"}
              </p>
              <p className="mt-1.5 text-xs text-ink-muted">
                Commanded signal (no RPM sensor)
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Daily Fan Runtime Chart */}
      <DailyRuntimeChart
        data={dailySeries}
        dataSourceMode={dataSourceMode}
        totalCycles={dateFilteredCycles.length}
      />

      {/* Searchable, Sortable Operation History Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Operation Log</CardTitle>
            <CardDescription>
              Recorded ON/OFF cycles ({visibleCycles.length} shown)
            </CardDescription>
          </div>

          <div className="relative w-full sm:w-72">
            <Label htmlFor={searchId} className="sr-only">
              Search fan operation history
            </Label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
            />
            <Input
              id={searchId}
              type="search"
              placeholder="Search reason, mode, status..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
        </CardHeader>

        <CardContent>
          {visibleCycles.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card-secondary px-4 text-center">
              <p className="text-sm font-medium text-ink">
                {dataSourceMode === "hardware" && fanCycles.length === 0
                  ? "No Hardware Operation Cycles Recorded"
                  : "No Matching Fan Cycles"}
              </p>
              <p className="mt-1 max-w-md text-xs text-ink-muted">
                {dataSourceMode === "hardware" && fanCycles.length === 0
                  ? "Connect ESP32-S2 hardware to log actual ON/OFF cycles, or enable optional Demo Mode in Settings."
                  : "Adjust your search query or selected date range."}
              </p>
            </div>
          ) : (
            <div
              className="overflow-x-auto rounded-xl border border-line"
              tabIndex={0}
              role="region"
              aria-label="Fan operation history table"
            >
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead className="border-b border-line bg-card-secondary text-ink-muted">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("status")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Status</span>
                        {renderSortIcon("status")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("startedAt")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Start Time</span>
                        {renderSortIcon("startedAt")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("stoppedAt")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Stop Time</span>
                        {renderSortIcon("stoppedAt")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("duration")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Duration</span>
                        {renderSortIcon("duration")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("mode")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Mode</span>
                        {renderSortIcon("mode")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("commandedPwmPercent")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Cmd PWM</span>
                        {renderSortIcon("commandedPwmPercent")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("startTempC")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Start Temp</span>
                        {renderSortIcon("startTempC")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort("stopTempC")}
                        className="inline-flex items-center gap-1 hover:text-ink cursor-pointer"
                      >
                        <span>Stop Temp</span>
                        {renderSortIcon("stopTempC")}
                      </button>
                    </th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">
                      Activation Reason
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-card">
                  {visibleCycles.map((cycle: FanOperationCycle) => {
                    const isActive = cycle.status === "active";
                    const dur = getCycleDurationSeconds(
                      cycle,
                      effectiveNowMs || referenceDate.getTime()
                    );
                    return (
                      <tr
                        key={cycle.id}
                        className={cn(
                          "transition-colors hover:bg-hover/40",
                          isActive && "bg-card-secondary/50"
                        )}
                      >
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          {isActive ? (
                            <Badge variant="brand">
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 animate-pulse rounded-full bg-white"
                              />
                              <span>Active</span>
                            </Badge>
                          ) : (
                            <Badge variant="inactive">Completed</Badge>
                          )}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-ink tabular-nums">
                          {formatDateTime(cycle.startedAt)}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-ink-muted tabular-nums">
                          {cycle.stoppedAt ? (
                            formatDateTime(cycle.stoppedAt)
                          ) : (
                            <span className="font-medium text-accent">
                              Running
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap font-semibold text-ink tabular-nums">
                          {formatDuration(dur)}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <Badge
                            variant={cycle.mode === "AUTO" ? "info" : "warning"}
                          >
                            {cycle.mode}
                          </Badge>
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap font-medium text-ink tabular-nums">
                          {cycle.commandedPwmPercent}%
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-ink tabular-nums">
                          {cycle.startTempC !== null
                            ? `${cycle.startTempC.toFixed(1)} °C`
                            : "--"}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap text-ink-muted tabular-nums">
                          {cycle.stopTempC !== null
                            ? `${cycle.stopTempC.toFixed(1)} °C`
                            : isActive
                              ? "Pending"
                              : "--"}
                        </td>
                        <td className="px-3.5 py-3 text-ink-muted max-w-xs truncate">
                          {cycle.activationReason}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
