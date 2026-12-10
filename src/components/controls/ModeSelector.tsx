"use client";

import { Cpu, Sliders } from "lucide-react";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";
import type { OperatingMode } from "@/types/system";

export function ModeSelector() {
  const {
    operatingMode,
    setOperatingMode,
    dataSourceMode,
    isHardwareConnected,
    hardwareCommandPending,
  } = useSimulation();

  const isDisabled =
    (dataSourceMode === "hardware" && !isHardwareConnected) ||
    hardwareCommandPending;

  const modes: {
    value: OperatingMode;
    title: string;
    description: string;
    icon: typeof Cpu;
  }[] = [
    {
      value: "AUTO",
      title: "AUTO Mode",
      description:
        "Hysteresis control driven by DHT11 temperature thresholds",
      icon: Cpu,
    },
    {
      value: "MANUAL",
      title: "MANUAL Mode",
      description:
        "Direct ON/OFF and commanded PWM override (bypasses thresholds)",
      icon: Sliders,
    },
  ];

  return (
    <div
      className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      role="radiogroup"
      aria-label="Fan operating mode"
    >
      {modes.map((mode) => {
        const Icon = mode.icon;
        const selected = operatingMode === mode.value;
        return (
          <button
            key={mode.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={isDisabled}
            onClick={() => setOperatingMode(mode.value)}
            className={cn(
              "flex items-start gap-3 rounded-[18px] border p-4 text-left transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-55",
              selected
                ? "border-[var(--accent-primary)]/50 bg-card-secondary shadow-[0_6px_18px_rgba(21,159,239,0.14)]"
                : "border-line bg-card hover:bg-hover"
            )}
          >
            <div
              className={cn(
                "mt-0.5 flex h-9.5 w-9.5 shrink-0 items-center justify-center rounded-xl border",
                selected
                  ? "bg-nav-active border-transparent text-white"
                  : "border-line bg-card-secondary text-ink-muted"
              )}
            >
              <Icon aria-hidden="true" className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  {mode.title}
                </span>
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full border",
                    selected
                      ? "bg-nav-active border-transparent"
                      : "border-ink-muted/50 bg-transparent"
                  )}
                  aria-hidden="true"
                />
              </div>
              <p className="mt-1 text-xs text-ink-muted">{mode.description}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}
