"use client";

import { AlertTriangle, Cpu, Info, Sliders, WifiOff } from "lucide-react";
import { ModeSelector } from "@/components/controls/ModeSelector";
import { TemperatureThreshold } from "@/components/controls/TemperatureThreshold";
import { MotorStatus } from "@/components/dashboard/MotorStatus";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";

export function FanControl() {
  const {
    operatingMode,
    telemetry,
    manualControl,
    thresholds,
    autoControlPhase,
    dataSourceMode,
    setManualMotorOn,
    setManualPwm,
  } = useSimulation();

  const isDisconnected = dataSourceMode === "hardware";
  const isAuto = operatingMode === "AUTO";
  const isManual = operatingMode === "MANUAL";

  const autoPhaseDetails: Record<
    typeof autoControlPhase,
    { label: string; description: string }
  > = {
    cooling_active: {
      label: "Cooling Active",
      description: `Measured temperature (${telemetry.temperatureC?.toFixed(1) ?? "--"}°C) is at or above ${thresholds.activationTempC.toFixed(1)}°C.`,
    },
    hysteresis_hold: {
      label: "Hysteresis Hold",
      description: `Temperature (${telemetry.temperatureC?.toFixed(1) ?? "--"}°C) is inside the ${thresholds.deactivationTempC.toFixed(1)}°C–${thresholds.activationTempC.toFixed(1)}°C deadband; motor stays ON.`,
    },
    standby: {
      label: "Standby",
      description: `Temperature (${telemetry.temperatureC?.toFixed(1) ?? "--"}°C) is at or below ${thresholds.deactivationTempC.toFixed(1)}°C; motor stays OFF.`,
    },
    manual_override: {
      label: "Paused (Manual Mode)",
      description:
        "Automatic hysteresis evaluation is bypassed while Manual Mode is active.",
    },
    unavailable: {
      label: "DHT11 Unavailable",
      description:
        "Automatic threshold evaluation is paused while DHT11 telemetry is unavailable.",
    },
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Fan Control
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Configure automatic temperature hysteresis or manual PWM override
            for the 12V DC gear motor.
          </p>
        </div>

        {isDisconnected && (
          <Badge variant="inactive" className="self-start sm:self-auto">
            <WifiOff aria-hidden="true" className="h-3 w-3" />
            <span>HARDWARE DISCONNECTED</span>
          </Badge>
        )}
      </div>

      {/* Hardware / Demo Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-line bg-card px-4 py-3 text-xs text-ink-muted">
        <Info
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-accent-secondary"
        />
        <p>
          {isDisconnected
            ? "HARDWARE DISCONNECTED: Motor and mode controls are disabled until an ESP32-S2 controller is connected, or until you enable optional Demo Mode in Settings."
            : "DEMO MODE: Mode changes, thresholds, and PWM slider commands update the simulated L298N driver state only. No physical motor is connected."}
        </p>
      </div>

      {/* Operating Mode Selection */}
      <section aria-label="Operating mode selection">
        <ModeSelector />
      </section>

      {/* Visually Separated AUTO and MANUAL Control Panels + Summary */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* AUTO Section */}
        <div
          className={cn(
            "space-y-5 xl:col-span-4 transition-opacity",
            (!isAuto || isDisconnected) && "opacity-60"
          )}
        >
          <Card
            className={cn(
              isAuto &&
                !isDisconnected &&
                "border-[#2869E8]/45 dark:border-[#397BFF]/50"
            )}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Cpu aria-hidden="true" className="h-4 w-4 text-accent" />
                  <span>AUTO Mode</span>
                </CardTitle>
                <CardDescription>
                  Temperature-driven hysteresis control
                </CardDescription>
              </div>
              <Badge
                variant={
                  isDisconnected ? "inactive" : isAuto ? "brand" : "inactive"
                }
              >
                {isDisconnected
                  ? "OFFLINE"
                  : isAuto
                    ? "ACTIVE"
                    : "INACTIVE"}
              </Badge>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-line bg-card-secondary p-3">
                  <span className="text-ink-muted">Current Temp</span>
                  <p className="mt-1 text-lg font-semibold text-ink tabular-nums">
                    {telemetry.temperatureC !== null
                      ? `${telemetry.temperatureC.toFixed(1)} °C`
                      : "--.- °C"}
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-card-secondary p-3">
                  <span className="text-ink-muted">Auto State</span>
                  <p className="mt-1 text-sm font-semibold text-ink">
                    {isDisconnected
                      ? "Disconnected"
                      : autoPhaseDetails[autoControlPhase].label}
                  </p>
                </div>
              </div>

              <p className="rounded-xl border border-line bg-card-secondary/70 px-3.5 py-2.5 text-xs text-ink-muted">
                {isDisconnected
                  ? "Awaiting ESP32-S2 hardware connection before automatic hysteresis evaluation can begin."
                  : autoPhaseDetails[autoControlPhase].description}
              </p>
            </CardContent>
          </Card>

          <TemperatureThreshold
            title="AUTO Thresholds"
            description="Adjust activation and deactivation temperatures"
          />
        </div>

        {/* MANUAL Section */}
        <div
          className={cn(
            "xl:col-span-4 transition-opacity",
            (!isManual || isDisconnected) && "opacity-60"
          )}
        >
          <Card
            className={cn(
              "h-full",
              isManual &&
                !isDisconnected &&
                "border-[#D97706]/50 dark:border-[#FBBF24]/45"
            )}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sliders
                    aria-hidden="true"
                    className="h-4 w-4 text-[#D97706] dark:text-[#FBBF24]"
                  />
                  <span>MANUAL Mode</span>
                </CardTitle>
                <CardDescription>
                  Direct ON/OFF and commanded PWM output
                </CardDescription>
              </div>
              <Badge
                variant={
                  isDisconnected
                    ? "inactive"
                    : isManual
                      ? "warning"
                      : "inactive"
                }
              >
                {isDisconnected
                  ? "OFFLINE"
                  : isManual
                    ? "OVERRIDE ACTIVE"
                    : "STANDBY"}
              </Badge>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="flex items-start gap-2.5 rounded-xl border border-[#D97706]/30 bg-[#D97706]/10 px-3.5 py-2.5 text-xs text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#F59E0B]/15 dark:text-[#FBBF24]">
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <span>
                  Manual mode overrides automatic temperature threshold control.
                </span>
              </div>

              <div
                className={cn(
                  "flex items-center justify-between rounded-xl border p-4 transition-colors",
                  isManual && !isDisconnected && manualControl.motorOn
                    ? "border-[#2869E8]/40 dark:border-[#397BFF]/45 bg-card-secondary"
                    : "border-line bg-card-secondary"
                )}
              >
                <div>
                  <Label
                    htmlFor="manual-motor-switch"
                    className="text-sm font-semibold text-ink cursor-pointer"
                  >
                    Motor Power
                  </Label>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Commanded 12V motor ON / OFF
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "text-xs font-semibold tabular-nums",
                      !isDisconnected && manualControl.motorOn
                        ? "text-[#3563FF] dark:text-[#39B8FF]"
                        : "text-ink-muted"
                    )}
                  >
                    {isDisconnected
                      ? "OFFLINE"
                      : manualControl.motorOn
                        ? "ON"
                        : "OFF"}
                  </span>
                  <Switch
                    id="manual-motor-switch"
                    checked={manualControl.motorOn}
                    disabled={isDisconnected || !isManual}
                    onCheckedChange={setManualMotorOn}
                    aria-label="Toggle manual motor ON or OFF"
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-line bg-card-secondary p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <Label
                      htmlFor="manual-pwm-slider"
                      className="text-sm font-semibold text-ink"
                    >
                      Commanded PWM
                    </Label>
                    <p className="text-xs text-ink-muted">
                      L298N duty cycle (0% – 100%)
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-semibold text-ink tabular-nums">
                      {isDisconnected
                        ? "--%"
                        : `${manualControl.motorOn ? manualControl.pwmPercent : 0}%`}
                    </span>
                    {!isDisconnected && !manualControl.motorOn && (
                      <p className="text-[11px] text-ink-muted">
                        Preset: {manualControl.pwmPercent}%
                      </p>
                    )}
                  </div>
                </div>

                <Slider
                  id="manual-pwm-slider"
                  value={[manualControl.pwmPercent]}
                  min={0}
                  max={100}
                  step={5}
                  disabled={isDisconnected || !isManual}
                  onValueChange={(vals) => setManualPwm(vals[0] ?? 0)}
                  aria-label="Commanded PWM percentage"
                />

                <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                  <span>0%</span>
                  <span>25%</span>
                  <span>50%</span>
                  <span>75%</span>
                  <span>100%</span>
                </div>

                <p className="border-t border-line pt-2.5 text-[11px] text-ink-muted">
                  PWM represents the commanded drive signal only (no tachometer
                  or measured RPM).
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live Motor Summary */}
        <div className="xl:col-span-4">
          <MotorStatus showControlLink={false} />
        </div>
      </div>
    </div>
  );
}
