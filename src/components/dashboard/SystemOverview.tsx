"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Fan,
  Thermometer,
  Waves,
} from "lucide-react";
import { EcoBreezeLogo } from "@/components/brand/EcoBreezeLogo";
import { EventLog } from "@/components/dashboard/EventLog";
import { MotorStatus } from "@/components/dashboard/MotorStatus";
import { SensorCard } from "@/components/dashboard/SensorCard";
import { TemperatureChart } from "@/components/dashboard/TemperatureChart";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";

const CONDITION_META: Record<
  "normal" | "warning" | "critical" | "disconnected",
  { label: string; variant: BadgeProps["variant"]; dotClass: string }
> = {
  normal: {
    label: "NORMAL",
    variant: "normal",
    dotClass: "bg-[#059669] dark:bg-[#34F5A3]",
  },
  warning: {
    label: "WARNING",
    variant: "warning",
    dotClass: "bg-[#D97706] dark:bg-[#FBBF24]",
  },
  critical: {
    label: "CRITICAL",
    variant: "critical",
    dotClass: "bg-[#DC2626] dark:bg-[#FB7185]",
  },
  disconnected: {
    label: "DISCONNECTED",
    variant: "inactive",
    dotClass: "bg-ink-muted",
  },
};

function getTrendMeta(trend: "rising" | "falling" | "steady") {
  if (trend === "rising") {
    return { icon: ArrowUpRight, label: "Rising" };
  }
  if (trend === "falling") {
    return { icon: ArrowDownRight, label: "Falling" };
  }
  return { icon: ArrowRight, label: "Steady" };
}

export function SystemOverview() {
  const {
    telemetry,
    dataSourceMode,
    operatingMode,
    thresholds,
    temperatureStatus,
    humidityStatus,
    temperatureTrend,
    humidityTrend,
    systemCondition,
  } = useSimulation();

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

  const tempTrendMeta = getTrendMeta(temperatureTrend);
  const TempTrendIcon = tempTrendMeta.icon;

  const humidityTrendMeta = getTrendMeta(humidityTrend);
  const HumidityTrendIcon = humidityTrendMeta.icon;

  return (
    <div className="space-y-6">
      {/* A. ECOBREEZE Page Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <EcoBreezeLogo className="h-4.5 w-4.5" />
            <span className="text-[11px] font-semibold uppercase tracking-widest text-accent">
              ECOBREEZE
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            System Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Smart Temperature-Controlled Cooling System.
          </p>
        </div>
        {dataSourceMode === "demo" && (
          <Badge variant="info" className="self-start sm:self-auto">
            Demo Mode — Simulated Data
          </Badge>
        )}
      </div>

      {/* B. Compact System Status Bar */}
      <section aria-label="System status">
        <div className="grid grid-cols-2 divide-y divide-line rounded-xl border border-line bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <span className="text-xs text-ink-muted">Operating Mode</span>
            <Badge variant={operatingMode === "AUTO" ? "info" : "warning"}>
              {operatingMode}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <span className="text-xs text-ink-muted">Hardware</span>
            <span className="text-xs font-semibold text-ink">
              {dataSourceMode === "demo" ? "Simulated" : "Disconnected"}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <span className="text-xs text-ink-muted">Motor Status</span>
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
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <span className="text-xs text-ink-muted">Condition</span>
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
          </div>
        </div>
      </section>

      {/* C. Three Balanced Sensor Cards */}
      <section aria-label="Sensor readings">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1 — Temperature (Emerald accent) */}
          <SensorCard
            title="Temperature"
            hardwareLabel="DHT11 Sensor"
            value={
              telemetry.temperatureC !== null
                ? telemetry.temperatureC.toFixed(1)
                : "--.-"
            }
            unit="°C"
            statusLabel={temperatureStatus}
            statusVariant={tempBadgeVariant}
            icon={Thermometer}
            accentTone={
              temperatureStatus === "HIGH"
                ? "critical"
                : temperatureStatus === "WARNING"
                  ? "amber"
                  : "emerald"
            }
            footerLeft={
              <span>
                Activation:{" "}
                <strong className="font-medium text-ink tabular-nums">
                  {thresholds.activationTempC.toFixed(1)} °C
                </strong>
              </span>
            }
            footerRight={
              <span className="inline-flex items-center gap-1">
                <TempTrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {telemetry.temperatureC !== null
                  ? tempTrendMeta.label
                  : "Unavailable"}
              </span>
            }
          />

          {/* Card 2 — Humidity (Cyan accent) */}
          <SensorCard
            title="Humidity"
            hardwareLabel="DHT11 Sensor"
            value={
              telemetry.humidityPercent !== null
                ? telemetry.humidityPercent.toFixed(1)
                : "--.-"
            }
            unit="%"
            statusLabel={humidityStatus}
            statusVariant={humidityBadgeVariant}
            icon={Waves}
            accentTone="cyan"
            footerLeft={<span>Relative humidity</span>}
            footerRight={
              <span className="inline-flex items-center gap-1">
                <HumidityTrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {telemetry.humidityPercent !== null
                  ? humidityTrendMeta.label
                  : "Unavailable"}
              </span>
            }
          />

          {/* Card 3 — Motor Status (Emerald active state) */}
          <SensorCard
            title="Motor Status"
            hardwareLabel="12V DC Gear Motor · L298N"
            value={
              dataSourceMode === "hardware"
                ? "OFFLINE"
                : telemetry.motorOn
                  ? "ON"
                  : "OFF"
            }
            statusLabel={operatingMode}
            statusVariant={operatingMode === "AUTO" ? "info" : "warning"}
            icon={Fan}
            accentTone={
              dataSourceMode === "hardware"
                ? "neutral"
                : telemetry.motorOn
                  ? "emerald"
                  : "neutral"
            }
            activeGlow={dataSourceMode === "demo" && telemetry.motorOn}
            footerLeft={<span>Commanded PWM (no RPM)</span>}
            footerRight={
              <strong className="font-semibold text-ink tabular-nums">
                {dataSourceMode === "hardware"
                  ? "0%"
                  : `${telemetry.commandedPwmPercent}%`}
              </strong>
            }
          />
        </div>
      </section>

      {/* D & E. Temperature History Centrepiece + Fan Operation Panel */}
      <section
        aria-label="Temperature history and fan operation"
        className="grid grid-cols-1 gap-5 lg:grid-cols-3"
      >
        <div className="lg:col-span-2">
          <TemperatureChart height={330} />
        </div>
        <div className="lg:col-span-1">
          <MotorStatus />
        </div>
      </section>

      {/* F. Recent Events */}
      <section aria-label="Recent system events">
        <EventLog maxItems={6} />
      </section>
    </div>
  );
}
