"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Thermometer,
  Waves,
} from "lucide-react";
import { TemperatureThreshold } from "@/components/controls/TemperatureThreshold";
import { HumidityChart } from "@/components/dashboard/HumidityChart";
import { TemperatureChart } from "@/components/dashboard/TemperatureChart";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";

export function TemperatureMonitor() {
  const {
    telemetry,
    thresholds,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    dataSourceMode,
    config,
    toggleSimulatedSensorAvailability,
  } = useSimulation();

  const isCompact = config.layoutDensity === "compact";
  const isDhtUnavailable = telemetry.availability.dht11 !== "simulated";

  const statusBadge: BadgeProps["variant"] =
    temperatureStatus === "HIGH"
      ? "critical"
      : temperatureStatus === "WARNING"
        ? "warning"
        : temperatureStatus === "NORMAL"
          ? "normal"
          : "inactive";

  const statusDescription: Record<typeof temperatureStatus, string> = {
    NORMAL: "Below warning band and activation threshold",
    WARNING: "Approaching configured activation threshold",
    HIGH: "Activation threshold reached or exceeded",
    UNAVAILABLE:
      dataSourceMode === "hardware"
        ? "ESP32-S2 hardware disconnected"
        : "DHT11 simulated fault active",
  };

  const TrendIcon =
    temperatureTrend === "rising"
      ? ArrowUpRight
      : temperatureTrend === "falling"
        ? ArrowDownRight
        : ArrowRight;

  return (
    <div className={cn(isCompact ? "space-y-4" : "space-y-6")}>
      {/* Primary Thermal & Humidity Summary */}
      <div
        className={cn(
          "grid grid-cols-1 lg:grid-cols-3",
          isCompact ? "gap-4" : "gap-5"
        )}
      >
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Thermometer aria-hidden="true" className="h-4 w-4 text-accent" />
                <span>DHT11 Ambient Temperature</span>
              </CardTitle>
              <CardDescription>
                {statusDescription[temperatureStatus]}
              </CardDescription>
            </div>
            <Badge variant={statusBadge}>{temperatureStatus}</Badge>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-semibold tracking-tight text-ink tabular-nums sm:text-6xl">
                  {telemetry.temperatureC !== null
                    ? telemetry.temperatureC.toFixed(1)
                    : "--.-"}
                </span>
                <span className="text-xl font-medium text-ink-muted">°C</span>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                <div className="rounded-lg border border-line bg-elevated px-3 py-2">
                  <span className="block text-[10px] uppercase tracking-wider">
                    Deactivation (Min)
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold text-ink tabular-nums">
                    {thresholds.deactivationTempC.toFixed(1)} °C
                  </span>
                </div>
                <div className="rounded-lg border border-line bg-elevated px-3 py-2">
                  <span className="block text-[10px] uppercase tracking-wider">
                    Activation (Max)
                  </span>
                  <span className="mt-0.5 block text-sm font-semibold text-ink tabular-nums">
                    {thresholds.activationTempC.toFixed(1)} °C
                  </span>
                </div>
                <div className="rounded-lg border border-line bg-elevated px-3 py-2">
                  <span className="block text-[10px] uppercase tracking-wider">
                    Trend
                  </span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold capitalize text-ink">
                    <TrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                    {telemetry.temperatureC !== null
                      ? temperatureTrend
                      : "N/A"}
                  </span>
                </div>
              </div>
            </div>

            {/* Classification Legend */}
            <div className="grid grid-cols-1 gap-2 border-t border-line pt-4 text-xs sm:grid-cols-3">
              <div className="flex items-center gap-2 text-ink-muted">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-emerald-500"
                />
                <span>
                  <strong className="text-ink">NORMAL:</strong> Below warning band
                </span>
              </div>
              <div className="flex items-center gap-2 text-ink-muted">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-amber-500"
                />
                <span>
                  <strong className="text-ink">WARNING:</strong> Approaching{" "}
                  {thresholds.activationTempC.toFixed(1)}°C
                </span>
              </div>
              <div className="flex items-center gap-2 text-ink-muted">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-rose-500"
                />
                <span>
                  <strong className="text-ink">HIGH:</strong>{" "}
                  &ge; {thresholds.activationTempC.toFixed(1)}°C (Fan ON)
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Humidity & Sensor Diagnostics Card */}
        <Card className="flex flex-col justify-between">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Waves aria-hidden="true" className="h-4 w-4 text-accent-secondary" />
                <span>DHT11 Humidity</span>
              </CardTitle>
              <CardDescription>Relative humidity reading</CardDescription>
            </div>
            <Badge
              variant={
                humidityStatus === "ELEVATED"
                  ? "warning"
                  : humidityStatus === "LOW"
                    ? "info"
                    : humidityStatus === "NORMAL"
                      ? "normal"
                      : "inactive"
              }
            >
              {humidityStatus}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-semibold tracking-tight text-ink tabular-nums">
                {telemetry.humidityPercent !== null
                  ? telemetry.humidityPercent.toFixed(1)
                  : "--.-"}
              </span>
              <span className="text-lg font-medium text-ink-muted">%</span>
            </div>

            <div className="rounded-lg border border-line bg-elevated/60 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Sensor Availability</span>
                <span className="font-medium capitalize text-ink">
                  {telemetry.availability.dht11}
                </span>
              </div>
            </div>

            {dataSourceMode === "demo" && (
              <Button
                variant={isDhtUnavailable ? "default" : "outline"}
                size="sm"
                className="w-full"
                onClick={() => toggleSimulatedSensorAvailability("dht11")}
              >
                <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                <span>
                  {isDhtUnavailable
                    ? "Restore DHT11 Simulation"
                    : "Simulate DHT11 Unavailable"}
                </span>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div
        className={cn(
          "grid grid-cols-1 lg:grid-cols-2",
          isCompact ? "gap-4" : "gap-5"
        )}
      >
        <TemperatureChart height={290} />
        <HumidityChart height={290} />
      </div>

      {/* Hysteresis Threshold Configuration */}
      <TemperatureThreshold />
    </div>
  );
}
