"use client";

import { AlertTriangle, Cpu, Fan, Info, Sliders } from "lucide-react";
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
    config,
    setManualMotorOn,
    setManualPwm,
  } = useSimulation();

  const isCompact = config.layoutDensity === "compact";
  const isDisconnected = dataSourceMode === "hardware";
  const isManual = operatingMode === "MANUAL";

  const autoPhaseDetails: Record<
    typeof autoControlPhase,
    { label: string; description: string }
  > = {
    cooling_active: {
      label: "Cooling Active",
      description: `Measured temperature (${telemetry.temperatureC?.toFixed(1) ?? "--"}°C) is at or above the ${thresholds.activationTempC.toFixed(1)}°C activation threshold.`,
    },
    hysteresis_hold: {
      label: "Hysteresis Hold",
      description: `Temperature (${telemetry.temperatureC?.toFixed(1) ?? "--"}°C) is between ${thresholds.deactivationTempC.toFixed(1)}°C and ${thresholds.activationTempC.toFixed(1)}°C; motor stays ON until deactivation threshold.`,
    },
    standby: {
      label: "Standby",
      description: `Temperature (${telemetry.temperatureC?.toFixed(1) ?? "--"}°C) is at or below the ${thresholds.deactivationTempC.toFixed(1)}°C deactivation threshold; motor remains OFF.`,
    },
    manual_override: {
      label: "Overridden by Manual Mode",
      description:
        "Automatic hysteresis evaluation is paused while Manual Mode is selected.",
    },
    unavailable: {
      label: "DHT11 Unavailable",
      description:
        "Automatic temperature control cannot evaluate thresholds because DHT11 data is unavailable.",
    },
  };

  return (
    <div className={cn(isCompact ? "space-y-4" : "space-y-6")}>
      {/* Simulation honesty notice */}
      <div className="flex items-start gap-3 rounded-xl border border-line bg-card px-4 py-3 text-xs text-ink-muted">
        <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <p>
          {isDisconnected
            ? "Hardware Mode is currently disconnected. Controls are disabled until an ESP32-S2 connection is available or Demo Mode is enabled."
            : "Frontend Simulation Active: Adjusting modes, thresholds, or manual PWM updates the simulated L298N control command state only — no physical 12V DC motor is connected."}
        </p>
      </div>

      {/* Mode selection */}
      <section aria-label="Operating mode selection">
        <ModeSelector />
      </section>

      <div
        className={cn(
          "grid grid-cols-1 lg:grid-cols-3",
          isCompact ? "gap-4" : "gap-6"
        )}
      >
        <div className={cn("lg:col-span-2", isCompact ? "space-y-4" : "space-y-6")}>
          {isManual ? (
            /* MANUAL MODE PANEL */
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sliders aria-hidden="true" className="h-4 w-4 text-amber-500" />
                    <span>Manual Motor Control</span>
                  </CardTitle>
                  <CardDescription>
                    Direct simulated command output to L298N Motor Driver
                  </CardDescription>
                </div>
                <Badge variant="warning">Manual Override Active</Badge>
              </CardHeader>

              <CardContent className="space-y-6">
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>
                    Manual mode overrides automatic temperature threshold
                    control. Switch back to AUTO mode to resume hysteresis
                    regulation.
                  </span>
                </div>

                {/* Motor ON/OFF Switch */}
                <div className="flex items-center justify-between rounded-xl border border-line bg-elevated/70 px-4 py-3.5">
                  <div>
                    <Label
                      htmlFor="manual-motor-switch"
                      className="text-sm font-semibold text-ink cursor-pointer"
                    >
                      12V DC Gear Motor Command
                    </Label>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      Toggle simulated motor power state (ON / OFF)
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-ink tabular-nums">
                      {manualControl.motorOn ? "ON" : "OFF"}
                    </span>
                    <Switch
                      id="manual-motor-switch"
                      checked={manualControl.motorOn}
                      disabled={isDisconnected}
                      onCheckedChange={setManualMotorOn}
                      aria-label="Toggle manual motor ON or OFF"
                    />
                  </div>
                </div>

                {/* PWM Slider */}
                <div className="space-y-3 rounded-xl border border-line bg-elevated/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <Label
                        htmlFor="manual-pwm-slider"
                        className="text-sm font-semibold text-ink"
                      >
                        Commanded PWM Duty Cycle
                      </Label>
                      <p className="text-xs text-ink-muted">
                        Selected output command (0% – 100%) sent to L298N ENA
                        channel
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-semibold text-ink tabular-nums">
                        {manualControl.motorOn ? manualControl.pwmPercent : 0}%
                      </span>
                      {!manualControl.motorOn && (
                        <p className="text-[11px] text-ink-muted">
                          Preset: {manualControl.pwmPercent}% (Motor OFF)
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
                    disabled={isDisconnected}
                    onValueChange={(vals) => setManualPwm(vals[0] ?? 0)}
                    aria-label="Commanded PWM percentage"
                  />

                  <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
                    <span>0% (Stop)</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>100% (Full Command)</span>
                  </div>

                  <p className="border-t border-line pt-2.5 text-[11px] text-ink-muted">
                    Note: This percentage represents the commanded PWM signal
                    only. No tachometer or RPM sensor is present on the hardware.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            /* AUTO MODE PANEL */
            <div className={cn(isCompact ? "space-y-4" : "space-y-6")}>
              <Card>
                <CardHeader className="flex flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Cpu aria-hidden="true" className="h-4 w-4 text-accent" />
                      <span>Automatic Control State</span>
                    </CardTitle>
                    <CardDescription>
                      Live hysteresis evaluation from simulated DHT11 readings
                    </CardDescription>
                  </div>
                  <Badge variant="info">AUTO ACTIVE</Badge>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-line bg-elevated p-3.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        Current Temp
                      </span>
                      <p className="mt-1 text-xl font-semibold text-ink tabular-nums">
                        {telemetry.temperatureC !== null
                          ? `${telemetry.temperatureC.toFixed(1)} °C`
                          : "-- °C"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line bg-elevated p-3.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        Control Phase
                      </span>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {autoPhaseDetails[autoControlPhase].label}
                      </p>
                    </div>
                    <div className="rounded-lg border border-line bg-elevated p-3.5">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                        Commanded PWM
                      </span>
                      <p className="mt-1 text-xl font-semibold text-ink tabular-nums">
                        {isDisconnected
                          ? "0%"
                          : `${telemetry.commandedPwmPercent}%`}
                      </p>
                    </div>
                  </div>

                  <p className="rounded-lg border border-line bg-elevated/50 px-3.5 py-2.5 text-xs text-ink-muted">
                    {autoPhaseDetails[autoControlPhase].description}
                  </p>
                </CardContent>
              </Card>

              <TemperatureThreshold />
            </div>
          )}

          {/* Concise Logic Reference */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Fan aria-hidden="true" className="h-4 w-4 text-accent-secondary" />
                <span>AUTO / MANUAL Control Logic</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 text-xs text-ink-muted sm:grid-cols-2">
              <div className="rounded-lg border border-line bg-elevated/50 p-3.5">
                <p className="font-semibold text-ink">AUTO Mode (Hysteresis)</p>
                <p className="mt-1.5 leading-relaxed">
                  Turns the 12V motor ON when temperature reaches or exceeds the
                  activation threshold, turns it OFF at or below the deactivation
                  threshold, and holds the prior state inside the deadband.
                </p>
              </div>
              <div className="rounded-lg border border-line bg-elevated/50 p-3.5">
                <p className="font-semibold text-ink">
                  MANUAL Mode (Command Override)
                </p>
                <p className="mt-1.5 leading-relaxed">
                  Overrides automatic temperature evaluation so you can test the
                  ON/OFF command and 0–100% L298N PWM duty-cycle setting
                  directly in the simulation.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <MotorStatus />
        </div>
      </div>
    </div>
  );
}
