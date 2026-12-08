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
                ? "normal"
                : "inactive"
          }
        >
          {isDisconnected ? "OFFLINE" : motorActive ? "ON" : "OFF"}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div
          className={cn(
            "flex items-center gap-3.5 rounded-lg border p-3.5 transition-colors",
            motorActive
              ? "border-[#059669]/30 bg-elevated dark:border-[#34F5A3]/30"
              : "border-line bg-elevated"
          )}
        >
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-colors",
              motorActive
                ? "border-[#059669]/35 bg-[#059669]/12 text-[#059669] dark:border-[#34F5A3]/45 dark:bg-[#34F5A3]/14 dark:text-[#34F5A3]"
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
              className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCEBE2] dark:bg-[#080F0C]"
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
                    ? "bg-[#059669] dark:bg-[#34F5A3]"
                    : "bg-ink-muted/35"
                )}
                style={{ width: `${pwm}%` }}
              />
            </div>
            <p className="text-[11px] text-ink-muted">
              Commanded signal (no RPM sensor)
            </p>
          </div>
        </div>

        <dl className="divide-y divide-line rounded-lg border border-line bg-elevated/60 dark:bg-elevated/40 text-xs">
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
