"use client";

import { ChevronRight, Fan } from "lucide-react";
import Link from "next/link";
import type React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
    isHardwareConnected,
  } = useSimulation();

  const isDisconnected = dataSourceMode === "hardware" && !isHardwareConnected;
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
    <Card className="flex flex-col justify-between">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-base">Fan Operation</CardTitle>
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

      <CardContent className="space-y-4">
        <div
          className={cn(
            "flex items-center gap-3.5 rounded-xl border p-3.5 transition-colors",
            motorActive
              ? "border-[var(--accent-primary)]/45 bg-card-secondary"
              : "border-line bg-card-secondary"
          )}
        >
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-all",
              motorActive
                ? "bg-nav-active border-transparent text-white shadow-[0_4px_14px_rgba(21,159,239,0.35)]"
                : "border-line bg-card text-accent"
            )}
            aria-hidden="true"
          >
            <Fan
              className={cn("h-5.5 w-5.5", motorActive && "fan-rotor-spinning")}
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
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="text-ink-muted">Commanded PWM</span>
              <span className="font-semibold text-ink tabular-nums">
                {pwm}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-elevated"
              role="progressbar"
              aria-label="Commanded motor PWM output percentage"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pwm}
            >
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-300",
                  motorActive ? "bg-nav-active" : "bg-ink-muted/35"
                )}
                style={{ width: `${pwm}%` }}
              />
            </div>
            <p className="text-[11px] text-ink-muted">
              Commanded signal (no RPM sensor)
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-line bg-card-secondary px-3 py-2">
            <dt className="text-ink-muted">Mode</dt>
            <dd className="mt-0.5 font-semibold text-ink">
              {operatingMode}{" "}
              <span className="font-normal text-ink-muted">
                ({isDisconnected ? "Offline" : phaseLabel[autoControlPhase]})
              </span>
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-card-secondary px-3 py-2">
            <dt className="text-ink-muted">Thresholds</dt>
            <dd className="mt-0.5 font-semibold text-ink tabular-nums">
              {thresholds.deactivationTempC}° / {thresholds.activationTempC}°C
            </dd>
          </div>
        </dl>

        {showControlLink && (
          <Button asChild variant="outline" size="sm" className="w-full justify-between">
            <Link href="/fan-control">
              <span>Open Fan Control</span>
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
