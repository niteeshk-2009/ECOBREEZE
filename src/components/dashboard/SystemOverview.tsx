"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Cpu,
  Fan,
  Thermometer,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import { EventLog } from "@/components/dashboard/EventLog";
import { MotorStatus } from "@/components/dashboard/MotorStatus";
import { SensorCard } from "@/components/dashboard/SensorCard";
import { TemperatureChart } from "@/components/dashboard/TemperatureChart";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSimulation } from "@/hooks/useSimulation";
import { cn, formatTimestamp } from "@/lib/utils";

const CONDITION_META: Record<
  "normal" | "warning" | "critical" | "disconnected",
  { label: string; variant: BadgeProps["variant"]; dotClass: string }
> = {
  normal: {
    label: "NORMAL",
    variant: "normal",
    dotClass: "bg-[var(--status-success)]",
  },
  warning: {
    label: "WARNING",
    variant: "warning",
    dotClass: "bg-[var(--status-warning)]",
  },
  critical: {
    label: "CRITICAL",
    variant: "critical",
    dotClass: "bg-[var(--status-error)]",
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
    hardwareConnectionState,
    isHardwareConnected,
    isTelemetryStale,
    connectedDevice,
    lastCommunicationAt,
    hardwareError,
    openWifiModal,
  } = useSimulation();

  const isHardwareOffline =
    dataSourceMode === "hardware" && !isHardwareConnected;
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

  const connectionLabel =
    dataSourceMode === "demo"
      ? "Simulated"
      : hardwareConnectionState === "connected"
        ? isTelemetryStale
          ? "Connected (Stale)"
          : "Wi-Fi Connected"
        : hardwareConnectionState === "reconnecting"
          ? "Reconnecting..."
          : hardwareConnectionState === "connecting"
            ? "Connecting..."
            : hardwareConnectionState === "discovering"
              ? "Discovering..."
              : hardwareConnectionState === "error"
                ? "Error"
                : "Disconnected";

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
            ECOBREEZE
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-ink">
            System Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Smart Temperature-Controlled Cooling System.
          </p>
        </div>

        {dataSourceMode === "demo" ? (
          <Badge variant="info" className="self-start sm:self-auto">
            Demo Mode — Simulated Readings
          </Badge>
        ) : isHardwareConnected ? (
          <Badge
            variant={isTelemetryStale ? "warning" : "normal"}
            className="self-start sm:self-auto"
          >
            <Wifi aria-hidden="true" className="h-3 w-3" />
            <span>
              {connectedDevice
                ? `Connected: ${connectedDevice.deviceName}`
                : "ESP32-S2 Connected"}
            </span>
          </Badge>
        ) : (
          <Badge
            variant={
              hardwareConnectionState === "error"
                ? "critical"
                : hardwareConnectionState === "reconnecting"
                  ? "warning"
                  : "inactive"
            }
            className="self-start sm:self-auto"
          >
            <WifiOff aria-hidden="true" className="h-3 w-3" />
            <span>{connectionLabel.toUpperCase()}</span>
          </Badge>
        )}
      </div>

      {/* Hardware Connection Notice Panel (Live status or Disconnected prompt) */}
      {dataSourceMode === "hardware" && (
        <section aria-label="Hardware connection status">
          <div className="flex flex-col justify-between gap-4 rounded-[18px] border border-line bg-card-secondary px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="bg-nav-active flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_4px_14px_rgba(21,159,239,0.28)]">
                {isTelemetryStale || hardwareConnectionState === "error" ? (
                  <AlertTriangle aria-hidden="true" className="h-5 w-5" />
                ) : (
                  <Cpu aria-hidden="true" className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-ink">
                    {isHardwareConnected
                      ? connectedDevice?.deviceName ?? "ESP32-S2 Connected"
                      : hardwareConnectionState === "error"
                        ? "HARDWARE CONNECTION ERROR"
                        : hardwareConnectionState === "reconnecting"
                          ? "RECONNECTING TO ESP32-S2"
                          : "HARDWARE DISCONNECTED"}
                  </h2>
                  <Badge
                    variant={
                      isHardwareConnected
                        ? isTelemetryStale
                          ? "warning"
                          : "normal"
                        : hardwareConnectionState === "error"
                          ? "critical"
                          : "inactive"
                    }
                  >
                    {isHardwareConnected
                      ? `${connectedDevice?.hardwareModel ?? "ESP32-S2"} • FW ${connectedDevice?.firmwareVersion ?? "1.0"}`
                      : "Wi-Fi Only"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  {hardwareError
                    ? hardwareError
                    : isTelemetryStale
                      ? `Telemetry stream delayed — last update at ${lastCommunicationAt ? formatTimestamp(lastCommunicationAt) : "--"}.`
                      : isHardwareConnected
                        ? `Receiving live DHT11 & L298N state over Wi-Fi${lastCommunicationAt ? ` (last packet ${formatTimestamp(lastCommunicationAt)})` : ""}.`
                        : "Connect an authenticated ECOBREEZE ESP32-S2 controller over Wi-Fi, or enable optional Demo Mode in Settings."}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={openWifiModal}
              className="shrink-0 self-start sm:self-center"
            >
              <Wifi aria-hidden="true" className="h-3.5 w-3.5" />
              <span>{isHardwareConnected ? "Manage Wi-Fi" : "Connect Hardware"}</span>
            </Button>
          </div>
        </section>
      )}

      {/* Horizontal Status Strip */}
      <section aria-label="System status">
        <div className="grid grid-cols-2 divide-y divide-line rounded-[18px] border border-line bg-card shadow-[0_6px_22px_rgba(21,159,239,0.06)] dark:shadow-[inset_0_1px_0_rgba(34,184,240,0.08),0_10px_28px_rgba(1,11,23,0.45)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <span className="text-xs text-ink-muted">Operating Mode</span>
            <Badge variant={operatingMode === "AUTO" ? "info" : "warning"}>
              {operatingMode}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <span className="text-xs text-ink-muted">Hardware Connection</span>
            <span className="text-xs font-semibold text-ink">
              {connectionLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <span className="text-xs text-ink-muted">Fan Status</span>
            <Badge
              variant={
                isHardwareOffline
                  ? "inactive"
                  : telemetry.motorOn
                    ? "brand"
                    : "inactive"
              }
            >
              {isHardwareOffline
                ? "OFFLINE"
                : telemetry.motorOn
                  ? "ON"
                  : "OFF"}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-2 px-4 py-3.5">
            <span className="text-xs text-ink-muted">System Condition</span>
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

      {/* Three Equally Sized Sensor Cards */}
      <section aria-label="Sensor readings">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Temperature Card */}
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
            watermarkKind="temperature"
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
                  : isHardwareOffline
                    ? "Disconnected"
                    : "Unavailable"}
              </span>
            }
          />

          {/* Humidity Card */}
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
            watermarkKind="humidity"
            accentTone={
              humidityStatus === "UNAVAILABLE" ? "neutral" : "cyan"
            }
            footerLeft={<span>Relative humidity</span>}
            footerRight={
              <span className="inline-flex items-center gap-1">
                <HumidityTrendIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {telemetry.humidityPercent !== null
                  ? humidityTrendMeta.label
                  : isHardwareOffline
                    ? "Disconnected"
                    : "Unavailable"}
              </span>
            }
          />

          {/* Fan Status Card */}
          <SensorCard
            title="Fan Status"
            hardwareLabel="12V DC Motor · L298N"
            value={
              isHardwareOffline
                ? "OFFLINE"
                : telemetry.motorOn
                  ? "ON"
                  : "OFF"
            }
            statusLabel={isHardwareOffline ? "DISCONNECTED" : operatingMode}
            statusVariant={
              isHardwareOffline
                ? "inactive"
                : operatingMode === "AUTO"
                  ? "info"
                  : "warning"
            }
            icon={Fan}
            watermarkKind="fan"
            accentTone={
              isHardwareOffline
                ? "neutral"
                : telemetry.motorOn
                  ? "blue"
                  : "neutral"
            }
            activeGlow={!isHardwareOffline && telemetry.motorOn}
            footerLeft={<span>Commanded PWM (no RPM)</span>}
            footerRight={
              <strong className="font-semibold text-ink tabular-nums">
                {isHardwareOffline
                  ? "--%"
                  : `${telemetry.commandedPwmPercent}%`}
              </strong>
            }
          />
        </div>
      </section>

      {/* Lower Two-Column Dashboard Section */}
      <section
        aria-label="Temperature history, fan operation, and recent events"
        className="grid grid-cols-1 gap-5 xl:grid-cols-12"
      >
        <div className="xl:col-span-7">
          <TemperatureChart height={380} />
        </div>

        <div className="flex flex-col gap-5 xl:col-span-5">
          <MotorStatus />
          <EventLog maxItems={4} />
        </div>
      </section>
    </div>
  );
}
