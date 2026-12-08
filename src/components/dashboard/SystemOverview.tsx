"use client";

import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Droplets,
  Fan,
  Thermometer,
  Waves,
  WifiOff,
} from "lucide-react";
import { EventLog } from "@/components/dashboard/EventLog";
import { HumidityChart } from "@/components/dashboard/HumidityChart";
import { MotorStatus } from "@/components/dashboard/MotorStatus";
import { SensorCard } from "@/components/dashboard/SensorCard";
import { TemperatureChart } from "@/components/dashboard/TemperatureChart";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { cn, formatTimestamp } from "@/lib/utils";

const CONDITION_META: Record<
  "normal" | "warning" | "critical" | "disconnected",
  { label: string; variant: BadgeProps["variant"]; dotClass: string }
> = {
  normal: {
    label: "Normal",
    variant: "normal",
    dotClass: "bg-emerald-500",
  },
  warning: {
    label: "Warning",
    variant: "warning",
    dotClass: "bg-amber-500",
  },
  critical: {
    label: "Critical",
    variant: "critical",
    dotClass: "bg-rose-500",
  },
  disconnected: {
    label: "Disconnected",
    variant: "inactive",
    dotClass: "bg-slate-400",
  },
};

export function SystemOverview() {
  const {
    telemetry,
    providerStatus,
    dataSourceMode,
    operatingMode,
    thresholds,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    systemCondition,
    config,
  } = useSimulation();

  const isCompact = config.layoutDensity === "compact";
  const conditionInfo = CONDITION_META[systemCondition];

  const tempBadgeVariant: BadgeProps["variant"] =
    temperatureStatus === "HIGH"
      ? "critical"
      : temperatureStatus === "WARNING"
        ? "warning"
        : temperatureStatus === "NORMAL"
          ? "normal"
          : "inactive";

  const humidityBadgeVariant: BadgeProps["variant"] =
    humidityStatus === "ELEVATED"
      ? "warning"
      : humidityStatus === "LOW"
        ? "info"
        : humidityStatus === "NORMAL"
          ? "normal"
          : "inactive";

  const liquidBadgeVariant: BadgeProps["variant"] =
    telemetry.liquidState === "detected"
      ? "warning"
      : telemetry.liquidState === "not_detected"
        ? "normal"
        : "inactive";

  const TrendIcon =
    temperatureTrend === "rising"
      ? ArrowUpRight
      : temperatureTrend === "falling"
        ? ArrowDownRight
        : ArrowRight;

  return (
    <div className={cn(isCompact ? "space-y-4" : "space-y-6")}>
      {/* A. System Status Strip */}
      <section aria-label="System status summary">
        <Card>
          <CardContent className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4 sm:p-5">
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Operating Mode
              </span>
              <div className="flex items-center gap-2">
                <Badge
                  variant={operatingMode === "AUTO" ? "info" : "warning"}
                  className="text-xs font-semibold"
                >
                  {operatingMode}
                </Badge>
                <span className="text-xs text-ink-muted">
                  {operatingMode === "AUTO"
                    ? "Hysteresis Control"
                    : "Manual Override"}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Hardware Connection
              </span>
              <div className="flex items-center gap-2">
                {dataSourceMode === "demo" ? (
                  <>
                    <Activity
                      aria-hidden="true"
                      className="h-4 w-4 text-cyan-500"
                    />
                    <span className="text-sm font-semibold text-ink">
                      Simulated
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff
                      aria-hidden="true"
                      className="h-4 w-4 text-ink-muted"
                    />
                    <span className="text-sm font-semibold text-ink-muted">
                      Disconnected
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Fan / Motor Status
              </span>
              <div className="flex items-center gap-2">
                <Badge
                  variant={
                    dataSourceMode === "hardware"
                      ? "inactive"
                      : telemetry.motorOn
                        ? "normal"
                        : "inactive"
                  }
                >
                  {dataSourceMode === "hardware"
                    ? "OFFLINE"
                    : telemetry.motorOn
                      ? "ON"
                      : "OFF"}
                </Badge>
                <span className="text-xs text-ink-muted tabular-nums">
                  {dataSourceMode === "hardware"
                    ? "No link"
                    : `${telemetry.commandedPwmPercent}% cmd PWM`}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                System Condition
              </span>
              <div className="flex items-center gap-2">
                <Badge variant={conditionInfo.variant}>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      conditionInfo.dotClass
                    )}
                  />
                  <span>{conditionInfo.label}</span>
                </Badge>
                <span className="hidden text-[11px] text-ink-muted xl:inline tabular-nums">
                  {providerStatus.connectionStatus === "simulated"
                    ? `Updated ${formatTimestamp(telemetry.timestamp)}`
                    : "ESP32-S2 Offline"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      {/* B. Sensor Monitoring Cards */}
      <section aria-label="Sensor monitoring cards">
        <div
          className={cn(
            "grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4",
            isCompact ? "gap-3.5" : "gap-5"
          )}
        >
          {/* 1. Temperature Card */}
          <SensorCard
            title="Temperature"
            subtitle="DHT11 Thermal Sensor"
            value={
              telemetry.temperatureC !== null
                ? telemetry.temperatureC.toFixed(1)
                : "--"
            }
            unit="°C"
            statusLabel={temperatureStatus}
            statusVariant={tempBadgeVariant}
            icon={Thermometer}
            accentTone={
              temperatureStatus === "HIGH"
                ? "rose"
                : temperatureStatus === "WARNING"
                  ? "amber"
                  : "cyan"
            }
            meta={
              <div className="flex items-center justify-between gap-2">
                <span>
                  Activation:{" "}
                  <strong className="font-medium text-ink tabular-nums">
                    {thresholds.activationTempC.toFixed(1)}°C
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1 capitalize">
                  <TrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                  {telemetry.temperatureC !== null
                    ? temperatureTrend
                    : "unavailable"}
                </span>
              </div>
            }
          />

          {/* 2. Humidity Card */}
          <SensorCard
            title="Humidity"
            subtitle="DHT11 Relative Humidity"
            value={
              telemetry.humidityPercent !== null
                ? telemetry.humidityPercent.toFixed(1)
                : "--"
            }
            unit="%"
            statusLabel={humidityStatus}
            statusVariant={humidityBadgeVariant}
            icon={Waves}
            accentTone="teal"
            meta={
              <div className="flex items-center justify-between gap-2">
                <span>Sensor: DHT11</span>
                <span className="capitalize">
                  {telemetry.availability.dht11}
                </span>
              </div>
            }
          />

          {/* 3. Motor Status Card */}
          <SensorCard
            title="Motor Status"
            subtitle="12V DC Motor + L298N"
            value={
              dataSourceMode === "hardware"
                ? "OFFLINE"
                : telemetry.motorOn
                  ? "ON"
                  : "OFF"
            }
            statusLabel={
              dataSourceMode === "hardware"
                ? "DISCONNECTED"
                : `${telemetry.commandedPwmPercent}% PWM CMD`
            }
            statusVariant={
              dataSourceMode === "hardware"
                ? "inactive"
                : telemetry.motorOn
                  ? "normal"
                  : "inactive"
            }
            icon={Fan}
            accentTone={telemetry.motorOn ? "teal" : "slate"}
            meta={
              <div className="flex items-center justify-between gap-2">
                <span>
                  Mode:{" "}
                  <strong className="font-medium text-ink">
                    {operatingMode}
                  </strong>
                </span>
                <span>Commanded signal (no RPM)</span>
              </div>
            }
          />

          {/* 4. Optical Liquid-Level Sensor Card */}
          <SensorCard
            title="Optical Liquid Level"
            subtitle="Binary Point Detection"
            value={
              telemetry.liquidState === "detected"
                ? "Detected"
                : telemetry.liquidState === "not_detected"
                  ? "Not Detected"
                  : "Unavailable"
            }
            statusLabel={
              telemetry.liquidState === "detected"
                ? "LIQUID DETECTED"
                : telemetry.liquidState === "not_detected"
                  ? "CLEAR"
                  : "UNAVAILABLE"
            }
            statusVariant={liquidBadgeVariant}
            icon={Droplets}
            accentTone={
              telemetry.liquidState === "detected" ? "amber" : "cyan"
            }
            meta={
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1">
                  {telemetry.availability.opticalLiquidSensor ===
                  "simulated" ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-emerald-500"
                    />
                  ) : (
                    <AlertCircle
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-rose-500"
                    />
                  )}
                  <span className="capitalize">
                    {telemetry.availability.opticalLiquidSensor}
                  </span>
                </span>
                <span>Optical switch only</span>
              </div>
            }
          />
        </div>
      </section>

      {/* C & D. Temperature History Graph + Fan Operation Panel */}
      <section
        aria-label="Temperature chart and fan operation"
        className={cn(
          "grid grid-cols-1 lg:grid-cols-3",
          isCompact ? "gap-3.5" : "gap-5"
        )}
      >
        <div className="lg:col-span-2">
          <TemperatureChart height={310} />
        </div>
        <div className="lg:col-span-1">
          <MotorStatus />
        </div>
      </section>

      {/* Humidity Chart + Recent System Events */}
      <section
        aria-label="Humidity history and recent system events"
        className={cn(
          "grid grid-cols-1 lg:grid-cols-2",
          isCompact ? "gap-3.5" : "gap-5"
        )}
      >
        <HumidityChart height={240} />
        <EventLog maxItems={7} />
      </section>
    </div>
  );
}
