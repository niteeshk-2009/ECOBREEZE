"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Thermometer,
  Waves,
  WifiOff,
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

export function TemperatureMonitor() {
  const {
    telemetry,
    thresholds,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    dataSourceMode,
    isHardwareConnected,
    connectedDevice,
    toggleDht11Availability,
  } = useSimulation();

  const isDhtUnavailable = telemetry.availability.dht11 === "unavailable";
  const isDisconnected = dataSourceMode === "hardware" && !isHardwareConnected;

  const statusBadge: BadgeProps["variant"] =
    temperatureStatus === "HIGH"
      ? "critical"
      : temperatureStatus === "WARNING"
        ? "warning"
        : temperatureStatus === "NORMAL"
          ? "normal"
          : "inactive";

  const TrendIcon =
    temperatureTrend === "rising"
      ? ArrowUpRight
      : temperatureTrend === "falling"
        ? ArrowDownRight
        : ArrowRight;

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Temperature Monitoring
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            DHT11 thermal and humidity telemetry with hysteresis thresholds.
          </p>
        </div>

        {isDisconnected ? (
          <Badge variant="inactive" className="self-start sm:self-auto">
            <WifiOff aria-hidden="true" className="h-3 w-3" />
            <span>HARDWARE DISCONNECTED</span>
          </Badge>
        ) : dataSourceMode === "hardware" ? (
          <Badge
            variant={isDhtUnavailable ? "critical" : "normal"}
            className="self-start sm:self-auto"
          >
            <span>
              {isDhtUnavailable
                ? "DHT11 FAULT (ESP32-S2)"
                : `Wi-Fi Live · ${connectedDevice?.deviceName ?? "ESP32-S2"}`}
            </span>
          </Badge>
        ) : (
          <Button
            variant={isDhtUnavailable ? "default" : "outline"}
            size="sm"
            onClick={toggleDht11Availability}
            className="self-start sm:self-auto"
          >
            <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
            <span>
              {isDhtUnavailable
                ? "Restore DHT11 Sensor"
                : "Simulate DHT11 Fault"}
            </span>
          </Button>
        )}
      </div>

      {/* Readings + Accessible Threshold Controls */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-5">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Thermometer aria-hidden="true" className="h-4 w-4 text-accent" />
                <span>Live DHT11 Readings</span>
              </CardTitle>
              <CardDescription>
                {isDisconnected
                  ? "ESP32-S2 hardware disconnected"
                  : dataSourceMode === "hardware"
                    ? "Live DHT11 temperature & humidity from ESP32-S2"
                    : "Current temperature, humidity, and classification"}
              </CardDescription>
            </div>
            <Badge variant={statusBadge}>{temperatureStatus}</Badge>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-line bg-card-secondary p-4">
                <span className="text-xs font-medium text-ink-muted">
                  Temperature
                </span>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-semibold text-ink tabular-nums sm:text-4xl">
                    {telemetry.temperatureC !== null
                      ? telemetry.temperatureC.toFixed(1)
                      : "--.-"}
                  </span>
                  <span className="text-sm font-medium text-ink-muted">°C</span>
                </div>
                <span className="mt-2 inline-flex items-center gap-1 text-xs capitalize text-ink-muted">
                  <TrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                  {telemetry.temperatureC !== null
                    ? temperatureTrend
                    : isDisconnected
                      ? "Disconnected"
                      : "Unavailable"}
                </span>
              </div>

              <div className="rounded-xl border border-line bg-card-secondary p-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-ink-muted">
                    Humidity
                  </span>
                  <Waves
                    aria-hidden="true"
                    className="h-3.5 w-3.5 text-accent-secondary"
                  />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-semibold text-ink tabular-nums sm:text-4xl">
                    {telemetry.humidityPercent !== null
                      ? telemetry.humidityPercent.toFixed(1)
                      : "--.-"}
                  </span>
                  <span className="text-sm font-medium text-ink-muted">%</span>
                </div>
                <span className="mt-2 block text-xs text-ink-muted">
                  Status: <strong className="text-ink">{humidityStatus}</strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-line bg-card-secondary px-3.5 py-2.5">
                <span className="text-ink-muted">Activation Threshold</span>
                <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
                  {thresholds.activationTempC.toFixed(1)} °C
                </p>
              </div>
              <div className="rounded-xl border border-line bg-card-secondary px-3.5 py-2.5">
                <span className="text-ink-muted">Deactivation Threshold</span>
                <p className="mt-0.5 text-sm font-semibold text-ink tabular-nums">
                  {thresholds.deactivationTempC.toFixed(1)} °C
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[11px] text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--status-success)]"
                />
                NORMAL (&lt;{" "}
                {Math.max(
                  thresholds.deactivationTempC,
                  thresholds.activationTempC - 2
                ).toFixed(1)}
                °C)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--status-warning)]"
                />
                WARNING (Approaching)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[var(--status-error)]"
                />
                HIGH (&ge; {thresholds.activationTempC.toFixed(1)}°C)
              </span>
            </div>
          </CardContent>
        </Card>

        <div className="xl:col-span-7">
          <TemperatureThreshold />
        </div>
      </div>

      {/* Temperature & Humidity Trend Graphs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <TemperatureChart height={320} />
        <HumidityChart height={320} />
      </div>
    </div>
  );
}
