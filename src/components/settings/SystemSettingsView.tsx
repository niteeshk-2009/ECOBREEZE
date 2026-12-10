"use client";

import {
  AlertTriangle,
  Cpu,
  Monitor,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { TemperatureThreshold } from "@/components/controls/TemperatureThreshold";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useSimulation } from "@/hooks/useSimulation";
import { useTheme } from "@/hooks/useTheme";
import { cn, formatDateTime } from "@/lib/utils";
import type { OperatingMode } from "@/types/system";

export function SystemSettingsView() {
  const {
    config,
    dataSourceMode,
    isRunning,
    hardwareConnectionState,
    connectedDevice,
    hardwareLock,
    lastCommunicationAt,
    hardwareCommandError,
    openWifiModal,
    disconnectHardware,
    forgetHardwareDevice,
    pauseSimulation,
    resumeSimulation,
    resetSimulation,
    setDefaultOperatingMode,
    setDemoSimulationEnabled,
  } = useSimulation();
  const { theme, mounted, setTheme } = useTheme();

  const themeOptions: {
    value: string;
    label: string;
    icon: typeof Sun;
  }[] = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">
          Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Wi-Fi hardware pairing, threshold configuration, operating defaults,
          optional Demo Mode, and appearance.
        </p>
      </div>

      {/* Connected Hardware Device Management */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wifi aria-hidden="true" className="h-4 w-4 text-accent" />
              <span>Wi-Fi Hardware Controller</span>
            </CardTitle>
            <CardDescription>
              Single active ECOBREEZE ESP32 device policy over Wi-Fi (no Bluetooth)
            </CardDescription>
          </div>
          <Badge
            variant={
              hardwareConnectionState === "connected"
                ? "normal"
                : hardwareConnectionState === "error"
                  ? "critical"
                  : hardwareConnectionState === "reconnecting"
                    ? "warning"
                    : "inactive"
            }
          >
            {hardwareConnectionState === "connected"
              ? "Connected"
              : hardwareConnectionState === "reconnecting"
                ? "Reconnecting..."
                : hardwareConnectionState === "error"
                  ? "Connection Error"
                  : "Disconnected"}
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          {connectedDevice ? (
            <div className="rounded-xl border border-line bg-card-secondary p-4 space-y-3">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="bg-nav-active flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white">
                    <Cpu aria-hidden="true" className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {connectedDevice.deviceName}
                    </p>
                    <p className="text-xs text-ink-muted font-mono">
                      ID: {connectedDevice.deviceId} • {connectedDevice.hardwareModel} • FW{" "}
                      {connectedDevice.firmwareVersion} • Protocol v
                      {connectedDevice.protocolVersion}
                    </p>
                    <p className="mt-1 text-[11px] text-ink-muted">
                      Transport:{" "}
                      {connectedDevice.transport === "cloud_mqtt_tls"
                        ? "Cloud MQTT over TLS"
                        : `Local Wi-Fi (${connectedDevice.address ?? "LAN"})`}
                      {lastCommunicationAt
                        ? ` • Last telemetry: ${formatDateTime(lastCommunicationAt)}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={openWifiModal}
                  >
                    <Wifi aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Wi-Fi Manager</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void disconnectHardware(connectedDevice.deviceId)
                    }
                  >
                    <WifiOff aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Disconnect</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      void forgetHardwareDevice(connectedDevice.deviceId)
                    }
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Remove Device</span>
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {connectedDevice.capabilities.map((cap) => (
                  <span
                    key={cap}
                    className="rounded-md border border-line bg-card px-2 py-0.5 text-[10px] font-medium text-ink-muted"
                  >
                    {cap}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-dashed border-line bg-card-secondary px-4 py-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-semibold text-ink">
                  No ESP32-S2 Hardware Connected
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Use the Wi-Fi Connection Manager to discover{" "}
                  <span className="font-mono">_ecobreeze._tcp</span> devices or verify a local IP.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={openWifiModal}
              >
                <Wifi aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Open Wi-Fi Manager</span>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 1. Temperature Configuration */}
      <TemperatureThreshold
        title="Temperature Configuration"
        description="Configure activation and deactivation thresholds (deactivation must be lower than activation)"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 2. Operating Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <SlidersHorizontal
                aria-hidden="true"
                className="h-4 w-4 text-accent"
              />
              <span>Operating Preferences</span>
            </CardTitle>
            <CardDescription>
              Default startup mode and measurement unit
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-ink">
                Default Operating Mode
              </Label>
              <div
                className="grid grid-cols-2 gap-2.5"
                role="radiogroup"
                aria-label="Default operating mode"
              >
                {(["AUTO", "MANUAL"] as OperatingMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={config.defaultOperatingMode === mode}
                    onClick={() => setDefaultOperatingMode(mode)}
                    className={cn(
                      "rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all cursor-pointer",
                      config.defaultOperatingMode === mode
                        ? "bg-nav-active border-transparent text-white shadow-[0_2px_10px_rgba(21,159,239,0.28)]"
                        : "border-line bg-card-secondary text-ink-muted hover:bg-hover hover:text-ink"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-line bg-card-secondary px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-ink">
                  Temperature Display Unit
                </p>
                <p className="text-[11px] text-ink-muted">
                  Standard engineering telemetry scale
                </p>
              </div>
              <Badge variant="info">Celsius (°C)</Badge>
            </div>
          </CardContent>
        </Card>

        {/* 3. Optional Demo Mode */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">Demo Mode (Optional)</CardTitle>
              <CardDescription>
                Hardware Mode is primary; enable Demo Mode to simulate telemetry
              </CardDescription>
            </div>
            <Badge
              variant={
                dataSourceMode === "demo"
                  ? isRunning
                    ? "info"
                    : "warning"
                  : "inactive"
              }
            >
              {dataSourceMode === "demo"
                ? isRunning
                  ? "Demo Running"
                  : "Demo Paused"
                : "Hardware Mode"}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            {hardwareCommandError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-[var(--status-error)]/40 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[#B91C1C] dark:text-[#FB7185]"
              >
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{hardwareCommandError}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card-secondary px-4 py-3">
              <div>
                <Label
                  htmlFor="demo-sim-toggle"
                  className="text-xs font-semibold text-ink cursor-pointer"
                >
                  Enable Demo Simulation
                </Label>
                <p className="text-[11px] text-ink-muted">
                  {hardwareLock.locked
                    ? "Disconnect ESP32 hardware first before switching to Demo Mode"
                    : "Simulated readings only — never mixed with hardware telemetry"}
                </p>
              </div>
              <Switch
                id="demo-sim-toggle"
                checked={config.demoSimulationEnabled}
                disabled={hardwareLock.locked && !config.demoSimulationEnabled}
                onCheckedChange={setDemoSimulationEnabled}
                aria-label="Enable optional demo simulation mode"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={dataSourceMode !== "demo" || !isRunning}
                onClick={pauseSimulation}
              >
                <Pause aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Pause</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={dataSourceMode !== "demo" || isRunning}
                onClick={resumeSimulation}
              >
                <Play aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Resume</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={dataSourceMode !== "demo"}
                onClick={resetSimulation}
              >
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Monitor
              aria-hidden="true"
              className="h-4 w-4 text-accent-secondary"
            />
            <span>Appearance</span>
          </CardTitle>
          <CardDescription>
            Choose light mode, dark mode, or follow your system preference
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div
            className="grid max-w-md grid-cols-3 gap-2.5"
            role="radiogroup"
            aria-label="Color theme preference"
          >
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const active = mounted && theme === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTheme(option.value)}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition-all cursor-pointer",
                    active
                      ? "bg-nav-active border-transparent text-white shadow-[0_2px_10px_rgba(21,159,239,0.28)]"
                      : "border-line bg-card-secondary text-ink-muted hover:bg-hover hover:text-ink"
                  )}
                >
                  <Icon aria-hidden="true" className="h-4 w-4" />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
