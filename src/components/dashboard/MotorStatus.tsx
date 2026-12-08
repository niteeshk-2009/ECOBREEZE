"use client";

import { ArrowRight, Fan } from "lucide-react";
import Link from "next/link";
import type React from "react";
import { Badge } from "@/components/ui/badge";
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

export function MotorStatus() {
  const {
    telemetry,
    operatingMode,
    thresholds,
    autoControlPhase,
    dataSourceMode,
  } = useSimulation();

  const isDisconnected = dataSourceMode === "hardware";
  const motorActive = !isDisconnected && telemetry.motorOn;
  const pwm = isDisconnected ? 0 : telemetry.commandedPwmPercent;

  // Higher commanded PWM yields slightly faster visual spin rate (still purely representative)
  const spinDurationSec = motorActive
    ? Math.max(0.55, 2.2 - (pwm / 100) * 1.55)
    : 0;

  const phaseLabel: Record<typeof autoControlPhase, string> = {
    cooling_active: "Cooling Active (>= Activation)",
    hysteresis_hold: "Hysteresis Hold (Cooling Down)",
    standby: "Standby (<= Deactivation)",
    manual_override: "Manual Override Active",
    unavailable: "Sensor Unavailable",
  };

  return (
    <Card className="flex h-full flex-col justify-between">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>Fan Operation Panel</CardTitle>
          <CardDescription>
            12V DC Gear Motor via L298N Driver
          </CardDescription>
        </div>
        <Badge
          variant={
            isDisconnected
              ? "inactive"
              : motorActive
                ? "normal"
                : "inactive"
          }
        >
          {isDisconnected ? "OFFLINE" : motorActive ? "MOTOR ON" : "MOTOR OFF"}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        {/* Rotor & Commanded Output Indicator */}
        <div className="flex items-center gap-4 rounded-lg border border-line bg-elevated p-4">
          <div
            className={cn(
              "relative flex h-16 w-16 shrink-0 items-center justify-center rounded-full border",
              motorActive
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "border-line bg-card text-ink-muted"
            )}
            aria-hidden="true"
          >
            <Fan
              className={cn("h-9 w-9", motorActive && "fan-rotor-spinning")}
              style={
                motorActive
                  ? ({
                      "--fan-duration": `${spinDurationSec.toFixed(2)}s`,
                    } as React.CSSProperties)
                  : undefined
              }
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">
                Commanded PWM
              </span>
              <span className="text-xl font-semibold text-ink tabular-nums">
                {pwm}%
              </span>
            </div>

            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              role="progressbar"
              aria-label="Commanded motor PWM output percentage"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pwm}
            >
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-300",
                  motorActive
                    ? "bg-emerald-500 dark:bg-emerald-400"
                    : "bg-slate-400 dark:bg-slate-600"
                )}
                style={{ width: `${pwm}%` }}
              />
            </div>

            <p className="text-[11px] text-ink-muted">
              Commanded control signal only (no RPM sensor)
            </p>
          </div>
        </div>

        {/* Key parameters */}
        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-line bg-elevated/50 px-3 py-2.5">
            <dt className="text-ink-muted">Operating Mode</dt>
            <dd className="mt-1 font-semibold text-ink">{operatingMode}</dd>
          </div>
          <div className="rounded-lg border border-line bg-elevated/50 px-3 py-2.5">
            <dt className="text-ink-muted">Activation Threshold</dt>
            <dd className="mt-1 font-semibold text-ink tabular-nums">
              {thresholds.activationTempC.toFixed(1)} °C
            </dd>
          </div>
          <div className="col-span-2 rounded-lg border border-line bg-elevated/50 px-3 py-2.5">
            <dt className="text-ink-muted">Control Logic State</dt>
            <dd className="mt-1 font-medium text-ink">
              {isDisconnected
                ? "Disconnected (No active control link)"
                : phaseLabel[autoControlPhase]}
            </dd>
          </div>
        </dl>

        <Button asChild variant="outline" size="sm" className="w-full">
          <Link href="/fan-control">
            <span>Open Fan Control</span>
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
