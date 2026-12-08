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

interface MotorStatusProps {
  showControlLink?: boolean;
}

export function MotorStatus({ showControlLink = true }: MotorStatusProps) {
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

  const spinDurationSec = motorActive
    ? Math.max(0.6, 2.2 - (pwm / 100) * 1.55)
    : 0;

  const phaseLabel: Record<typeof autoControlPhase, string> = {
    cooling_active: "Cooling Active",
    hysteresis_hold: "Hysteresis Hold",
    standby: "Standby",
    manual_override: "Manual Override",
    unavailable: "Sensor Unavailable",
  };

  return (
    <Card className="flex h-full flex-col justify-between">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="text-base">Fan Operation</CardTitle>
          <CardDescription>Control summary &amp; thresholds</CardDescription>
        </div>
        <Badge
          variant={
            isDisconnected
              ? "inactive"
              : motorActive
                ? "brand"
                : "inactive"
          }
        >
          {isDisconnected ? "OFFLINE" : motorActive ? "ON" : "OFF"}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div
          className={cn(
            "bg-gradient-surface flex items-center gap-3.5 rounded-xl border p-4 transition-colors",
            motorActive
              ? "border-[#3563FF]/40 dark:border-[#397BFF]/45 dark:shadow-[0_0_20px_rgba(40,117,255,0.18)]"
              : "border-line"
          )}
        >
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-all",
              motorActive
                ? "border-transparent bg-gradient-brand text-white shadow-[0_4px_18px_rgba(40,117,255,0.45)]"
                : "border-line bg-card text-ink-muted"
            )}
            aria-hidden="true"
          >
            <Fan
              className={cn("h-6 w-6", motorActive && "fan-rotor-spinning")}
              style={
                motorActive
                  ? ({
                      "--fan-duration": `${spinDurationSec.toFixed(2)}s`,
                    } as React.CSSProperties)
                  : undefined
              }
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-ink-muted">Commanded PWM</span>
              <span className="text-base font-semibold text-ink tabular-nums">
                {pwm}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-[#E1E9F5] dark:bg-[#070D1B]"
              role="progressbar"
              aria-label="Commanded motor PWM output percentage"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pwm}
            >
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-300",
                  motorActive ? "bg-gradient-brand" : "bg-ink-subtle/40"
                )}
                style={{ width: `${pwm}%` }}
              />
            </div>
            <p className="text-[11px] text-ink-muted">
              Commanded signal (no RPM sensor)
            </p>
          </div>
        </div>

        <dl className="divide-y divide-line rounded-xl border border-line bg-card-secondary/80 text-xs">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-muted">Operating Mode</dt>
            <dd className="font-semibold text-ink">
              {operatingMode}{" "}
              <span className="font-normal text-ink-muted">
                ({isDisconnected ? "Disconnected" : phaseLabel[autoControlPhase]})
              </span>
            </dd>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-muted">Activation Threshold</dt>
            <dd className="font-semibold text-ink tabular-nums">
              {thresholds.activationTempC.toFixed(1)} °C
            </dd>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <dt className="text-ink-muted">Deactivation Threshold</dt>
            <dd className="font-semibold text-ink tabular-nums">
              {thresholds.deactivationTempC.toFixed(1)} °C
            </dd>
          </div>
        </dl>

        {showControlLink && (
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link href="/fan-control">
              <span>Manage Fan Control</span>
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
