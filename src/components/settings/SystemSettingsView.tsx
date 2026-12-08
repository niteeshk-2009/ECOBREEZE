"use client";

import {
  Monitor,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sun,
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
import { cn } from "@/lib/utils";
import type { OperatingMode } from "@/types/system";

export function SystemSettingsView() {
  const {
    config,
    dataSourceMode,
    isRunning,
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
          Threshold configuration, operating defaults, optional Demo Mode, and
          appearance.
        </p>
      </div>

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
                        ? "border-transparent bg-gradient-brand text-white shadow-[0_2px_10px_rgba(36,91,255,0.24)]"
                        : "border-line bg-card-secondary/70 text-ink-muted hover:bg-card-secondary hover:text-ink"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-line bg-card-secondary/70 px-4 py-3">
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
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card-secondary/70 px-4 py-3">
              <div>
                <Label
                  htmlFor="demo-sim-toggle"
                  className="text-xs font-semibold text-ink cursor-pointer"
                >
                  Enable Demo Simulation
                </Label>
                <p className="text-[11px] text-ink-muted">
                  Simulated readings only — never mixed with hardware telemetry
                </p>
              </div>
              <Switch
                id="demo-sim-toggle"
                checked={config.demoSimulationEnabled}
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
            Choose dark mode, light mode, or follow your system preference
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
                      ? "border-transparent bg-gradient-brand text-white shadow-[0_2px_10px_rgba(36,91,255,0.24)]"
                      : "border-line bg-card-secondary/70 text-ink-muted hover:bg-card-secondary hover:text-ink"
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
