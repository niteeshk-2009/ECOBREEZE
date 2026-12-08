"use client";

import { Cpu, Monitor, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { TemperatureThreshold } from "@/components/controls/TemperatureThreshold";
import { Badge } from "@/components/ui/badge";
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
import { VERIFIED_HARDWARE_INVENTORY } from "@/lib/control-logic";
import { cn } from "@/lib/utils";
import type { LayoutDensity, OperatingMode } from "@/types/system";

export function SystemSettingsView() {
  const {
    config,
    setDefaultOperatingMode,
    setDemoSimulationEnabled,
    setLayoutDensity,
  } = useSimulation();
  const { theme, mounted, setTheme } = useTheme();

  const isCompact = config.layoutDensity === "compact";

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
    <div className={cn(isCompact ? "space-y-4" : "space-y-6")}>
      {/* 1. Temperature Configuration */}
      <TemperatureThreshold
        title="Temperature Configuration"
        description="Set automatic fan activation and deactivation thresholds (deactivation must be lower than activation)"
      />

      {/* 2. Operating Preferences & 3. Interface Preferences */}
      <div
        className={cn(
          "grid grid-cols-1 lg:grid-cols-2",
          isCompact ? "gap-4" : "gap-6"
        )}
      >
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SlidersHorizontal aria-hidden="true" className="h-4 w-4 text-accent" />
              <span>Operating Preferences</span>
            </CardTitle>
            <CardDescription>
              Demonstration mode source, unit standard, and reset default mode
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            {/* Default operating mode */}
            <div className="space-y-2">
              <Label className="text-xs font-medium text-ink">
                Default Operating Mode (on Reset)
              </Label>
              <div
                className="grid grid-cols-2 gap-2"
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
                      "rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                      config.defaultOperatingMode === mode
                        ? "border-accent bg-elevated text-ink"
                        : "border-line bg-card text-ink-muted hover:text-ink"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Temperature unit */}
            <div className="flex items-center justify-between rounded-lg border border-line bg-elevated/60 px-3.5 py-3">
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

            {/* Demo simulation toggle */}
            <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-elevated/60 px-3.5 py-3">
              <div>
                <Label
                  htmlFor="demo-sim-toggle"
                  className="text-xs font-semibold text-ink cursor-pointer"
                >
                  Demo Simulation Mode
                </Label>
                <p className="text-[11px] text-ink-muted">
                  Disable to preview the Hardware Disconnected state
                </p>
              </div>
              <Switch
                id="demo-sim-toggle"
                checked={config.demoSimulationEnabled}
                onCheckedChange={setDemoSimulationEnabled}
                aria-label="Toggle demo simulation mode"
              />
            </div>
          </CardContent>
        </Card>

        {/* Interface Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor aria-hidden="true" className="h-4 w-4 text-accent-secondary" />
              <span>Interface Preferences</span>
            </CardTitle>
            <CardDescription>
              Control-room theme and workspace spacing density
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-ink">Color Theme</Label>
              <div
                className="grid grid-cols-3 gap-2"
                role="radiogroup"
                aria-label="Theme preference"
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
                        "flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "border-accent bg-elevated text-ink"
                          : "border-line bg-card text-ink-muted hover:text-ink"
                      )}
                    >
                      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-medium text-ink">
                Layout Density
              </Label>
              <div
                className="grid grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="Layout density"
              >
                {(
                  [
                    { value: "comfortable", label: "Comfortable" },
                    { value: "compact", label: "Compact" },
                  ] as { value: LayoutDensity; label: string }[]
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={config.layoutDensity === item.value}
                    onClick={() => setLayoutDensity(item.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                      config.layoutDensity === item.value
                        ? "border-accent bg-elevated text-ink"
                        : "border-line bg-card text-ink-muted hover:text-ink"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Verified Hardware Scope Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu aria-hidden="true" className="h-4 w-4 text-accent" />
            <span>System Hardware Inventory (Scope Reference)</span>
          </CardTitle>
          <CardDescription>
            Dashboard telemetry is strictly scoped to the verified physical
            hardware bill of materials
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Verified hardware inventory table">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line text-ink-muted">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Component
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    System Role
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Dashboard Telemetry Scope
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {VERIFIED_HARDWARE_INVENTORY.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4 font-medium text-ink">
                      {item.name}
                    </td>
                    <td className="py-2.5 pr-4 text-ink-muted">{item.role}</td>
                    <td className="py-2.5 text-ink-muted">
                      {item.telemetryScope}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
