"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplets,
  Info,
  RefreshCw,
} from "lucide-react";
import { EventLog } from "@/components/dashboard/EventLog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { cn, formatDateTime } from "@/lib/utils";

export function LiquidLevelMonitor() {
  const {
    telemetry,
    dataSourceMode,
    lastLiquidChangeTimestamp,
    config,
    toggleSimulatedLiquidState,
    toggleSimulatedSensorAvailability,
  } = useSimulation();

  const isCompact = config.layoutDensity === "compact";
  const isDemo = dataSourceMode === "demo";
  const isAvailable = telemetry.availability.opticalLiquidSensor === "simulated";
  const isDetected = telemetry.liquidState === "detected";

  return (
    <div className={cn(isCompact ? "space-y-4" : "space-y-6")}>
      {/* Hardware accuracy notice */}
      <div className="flex items-start gap-3 rounded-xl border border-line bg-card px-4 py-3 text-xs text-ink-muted">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p>
          The Optical Liquid Level Sensor provides a discrete point-detection
          signal (<strong>Liquid Detected</strong> or{" "}
          <strong>Not Detected</strong>). It does not measure continuous
          tank-level percentages. Final sensor output polarity will be verified
          during hardware integration.
        </p>
      </div>

      <div
        className={cn(
          "grid grid-cols-1 lg:grid-cols-3",
          isCompact ? "gap-4" : "gap-6"
        )}
      >
        {/* Two-state visual indicator & details */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Droplets aria-hidden="true" className="h-4 w-4 text-accent" />
                <span>Optical Liquid-Level Sensor State</span>
              </CardTitle>
              <CardDescription>
                Discrete optical switch detection status (two-state representation)
              </CardDescription>
            </div>
            <Badge
              variant={
                !isAvailable
                  ? "inactive"
                  : isDetected
                    ? "warning"
                    : "normal"
              }
            >
              {!isAvailable
                ? "UNAVAILABLE"
                : isDetected
                  ? "LIQUID DETECTED"
                  : "NOT DETECTED"}
            </Badge>
          </CardHeader>

          <CardContent className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
            {/* Simple, accurate two-state tank illustration (no percentage scale) */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-elevated/70 p-6">
              <svg
                viewBox="0 0 180 180"
                className="h-44 w-44"
                role="img"
                aria-label={
                  !isAvailable
                    ? "Optical liquid sensor unavailable"
                    : isDetected
                      ? "Reservoir state illustration: Liquid detected at optical sensor point"
                      : "Reservoir state illustration: No liquid detected at optical sensor point"
                }
              >
                {/* Tank Outline */}
                <rect
                  x="34"
                  y="24"
                  width="112"
                  height="132"
                  rx="10"
                  fill="none"
                  stroke="currentColor"
                  className="text-slate-400 dark:text-slate-600"
                  strokeWidth="2.5"
                />

                {/* Two-state fill only: clear vs detected */}
                {isAvailable && isDetected && (
                  <rect
                    x="37"
                    y="82"
                    width="106"
                    height="71"
                    rx="7"
                    className="fill-cyan-500/25 stroke-cyan-500 dark:fill-cyan-400/25 dark:stroke-cyan-400"
                    strokeWidth="1.5"
                  />
                )}

                {/* Optical sensor probe marker */}
                <line
                  x1="22"
                  y1="92"
                  x2="52"
                  y2="92"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className={
                    !isAvailable
                      ? "stroke-slate-400"
                      : isDetected
                        ? "stroke-amber-500"
                        : "stroke-emerald-500"
                  }
                />
                <circle
                  cx="52"
                  cy="92"
                  r="5.5"
                  className={
                    !isAvailable
                      ? "fill-slate-400"
                      : isDetected
                        ? "fill-amber-500"
                        : "fill-emerald-500"
                  }
                />

                <text
                  x="90"
                  y="168"
                  textAnchor="middle"
                  className="fill-current text-[11px] font-medium text-ink-muted"
                >
                  {!isAvailable
                    ? "Sensor Offline"
                    : isDetected
                      ? "State: Liquid Detected"
                      : "State: Not Detected"}
                </text>
              </svg>
            </div>

            {/* Metadata & Demo Controls */}
            <div className="space-y-4">
              <div className="rounded-lg border border-line bg-elevated/60 p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">Current Detection State</span>
                  <span className="font-semibold text-ink">
                    {!isAvailable
                      ? "Unavailable"
                      : isDetected
                        ? "Liquid Detected"
                        : "Not Detected"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">Sensor Availability</span>
                  <span className="inline-flex items-center gap-1 font-medium capitalize text-ink">
                    {isAvailable ? (
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-emerald-500"
                      />
                    ) : (
                      <AlertTriangle
                        aria-hidden="true"
                        className="h-3.5 w-3.5 text-rose-500"
                      />
                    )}
                    {telemetry.availability.opticalLiquidSensor}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-line pt-3 text-xs">
                  <span className="inline-flex items-center gap-1 text-ink-muted">
                    <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                    Last State Change
                  </span>
                  <time
                    dateTime={lastLiquidChangeTimestamp}
                    className="font-medium text-ink tabular-nums"
                  >
                    {dataSourceMode === "hardware"
                      ? "N/A (Disconnected)"
                      : formatDateTime(lastLiquidChangeTimestamp)}
                  </time>
                </div>
              </div>

              {isDemo && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Demonstration Test Controls
                  </p>
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isAvailable}
                      onClick={toggleSimulatedLiquidState}
                    >
                      <RefreshCw aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>
                        Simulate{" "}
                        {isDetected ? "Not Detected" : "Liquid Detected"}
                      </span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        toggleSimulatedSensorAvailability("opticalLiquidSensor")
                      }
                    >
                      <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>
                        {isAvailable
                          ? "Simulate Sensor Unavailable"
                          : "Restore Optical Sensor"}
                      </span>
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Liquid-specific Event Log */}
        <EventLog
          maxItems={8}
          filterTypes={["liquid_changed", "sensor_unavailable"]}
          title="Liquid Sensor History"
          description="Recent optical detection and availability transitions"
        />
      </div>
    </div>
  );
}
