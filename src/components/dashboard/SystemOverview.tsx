"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Cpu,
  Fan,
  Settings,
  Thermometer,
  Waves,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { EcoBreezeLogo } from "@/components/brand/EcoBreezeLogo";
import { EventLog } from "@/components/dashboard/EventLog";
import { HumidityChart } from "@/components/dashboard/HumidityChart";
import { MotorStatus } from "@/components/dashboard/MotorStatus";
import { SensorCard } from "@/components/dashboard/SensorCard";
import { TemperatureChart } from "@/components/dashboard/TemperatureChart";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";

const CONDITION_META: Record<
  "normal" | "warning" | "critical" | "disconnected",
  { label: string; variant: BadgeProps["variant"]; dotClass: string }
> = {
  normal: {
    label: "NORMAL",
    variant: "normal",
    dotClass: "bg-[#2869E8] dark:bg-[#397BFF]",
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
    dotClass: "bg-ink-subtle",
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

  const isHardwareDisconnected = dataSourceMode === "hardware";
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
      {/* Page Heading */}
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

        {dataSourceMode === "demo" ? (
          <Badge variant="info" className="self-start sm:self-auto">
            DEMO MODE — Simulated Telemetry
          </Badge>
        ) : (
          <Badge variant="inactive" className="self-start sm:self-auto">
            <WifiOff aria-hidden="true" className="h-3 w-3" />
            <span>HARDWARE DISCONNECTED</span>
          </Badge>
        )}
      </div>

      {/* Hardware Connection Panel when Disconnected */}
      {isHardwareDisconnected && (
        <section aria-label="Hardware connection status">
          <div className="rounded-2xl border border-[#2869E8]/25 dark:border-[#397BFF]/30 bg-gradient-brand p-[1px] shadow-[0_6px_24px_rgba(36,91,255,0.16)]">
            <div className="flex flex-col justify-between gap-4 rounded-[15px] bg-card px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-brand text-white shadow-[0_4px_14px_rgba(36,91,255,0.28)]">
                  <Cpu aria-hidden="true" className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-ink">
                      HARDWARE DISCONNECTED
                    </h2>
                    <Badge variant="inactive">ESP32-S2 Offline</Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    No physical ESP32-S2 controller is currently attached. Live
                    DHT11 readings and fan commands are suspended until hardware
                    connects, or you can explicitly enable optional Demo Mode in
                    Settings.
                  </p>
                </div>
              </div>

              <Button
                asChild
                variant="secondary"
                size="sm"
                className="shrink-0 self-start sm:self-center"
              >
                <Link href="/settings">
                  <Settings aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Open Settings</span>
                </Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* A. System Status Strip */}
      <section aria-label="System status">
        <Card>
          <CardContent className="grid grid-cols-2 divide-y divide-line p-0 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <span className="text-xs text-ink-muted">Operating Mode</span>
              <Badge variant={operatingMode === "AUTO" ? "info" : "warning"}>
                {operatingMode}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <span className="text-xs text-ink-muted">Hardware</span>
              <span className="text-xs font-semibold text-ink">
                {dataSourceMode === "demo" ? "Simulated" : "Disconnected"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
              <span className="text-xs text-ink-muted">Fan Status</span>
              <Badge
                variant={
                  isHardwareDisconnected
                    ? "inactive"
                    : telemetry.motorOn
                      ? "brand"
                      : "inactive"
                }
              >
                {isHardwareDisconnected
                  ? "OFFLINE"
                  : telemetry.motorOn
                    ? "ON"
                    : "OFF"}
              </Badge>
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-3.5">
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
          </CardContent>
        </Card>
      </section>

      {/* B. Three Main Metric Cards */}
      <section aria-label="Sensor readings">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Card 1 — Temperature */}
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
                  : temperatureStatus === "UNAVAILABLE"
                    ? "neutral"
                    : "blue"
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
                  : "Disconnected"}
              </span>
            }
          />

          {/* Card 2 — Humidity */}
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
            accentTone={
              humidityStatus === "UNAVAILABLE" ? "neutral" : "cyan"
            }
            footerLeft={<span>Relative humidity</span>}
            footerRight={
              <span className="inline-flex items-center gap-1">
                <HumidityTrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {telemetry.humidityPercent !== null
                  ? humidityTrendMeta.label
                  : "Disconnected"}
              </span>
            }
          />

          {/* Card 3 — Motor Status */}
          <SensorCard
            title="Motor Status"
            hardwareLabel="12V DC Gear Motor · L298N"
            value={
              isHardwareDisconnected
                ? "OFFLINE"
                : telemetry.motorOn
                  ? "ON"
                  : "OFF"
            }
            statusLabel={isHardwareDisconnected ? "DISCONNECTED" : operatingMode}
            statusVariant={
              isHardwareDisconnected
                ? "inactive"
                : operatingMode === "AUTO"
                  ? "info"
                  : "warning"
            }
            icon={Fan}
            accentTone={
              isHardwareDisconnected
                ? "neutral"
                : telemetry.motorOn
                  ? "blue"
                  : "neutral"
            }
            activeGlow={!isHardwareDisconnected && telemetry.motorOn}
            footerLeft={<span>Commanded PWM (no RPM)</span>}
            footerRight={
              <strong className="font-semibold text-ink tabular-nums">
                {isHardwareDisconnected
                  ? "--%"
                  : `${telemetry.commandedPwmPercent}%`}
              </strong>
            }
          />
        </div>
      </section>

      {/* C & D. Temperature History + Humidity History Charts */}
      <section
        aria-label="Temperature and humidity history charts"
        className="grid grid-cols-1 gap-5 lg:grid-cols-2"
      >
        <TemperatureChart height={290} />
        <HumidityChart height={290} />
      </section>

      {/* E & F. Fan Operation Summary + Recent System Events */}
      <section
        aria-label="Fan operation summary and recent system events"
        className="grid grid-cols-1 gap-5 lg:grid-cols-3"
      >
        <div className="lg:col-span-1">
          <MotorStatus />
        </div>
        <div className="lg:col-span-2">
          <EventLog maxItems={6} />
        </div>
      </section>
    </div>
  );
}
