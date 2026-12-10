"use client";

import { AlertCircle, Check } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useSimulation } from "@/hooks/useSimulation";
import {
  DEFAULT_THRESHOLDS,
  MAX_THRESHOLD_C,
  MIN_THRESHOLD_C,
  validateThresholds,
} from "@/lib/control-logic";

interface TemperatureThresholdProps {
  title?: string;
  description?: string;
}

export function TemperatureThreshold({
  title = "Temperature Thresholds & Hysteresis",
  description = "Configure automatic fan activation and deactivation temperatures (°C)",
}: TemperatureThresholdProps) {
  const {
    thresholds,
    applyThresholds,
    resetThresholds,
    dataSourceMode,
    isHardwareConnected,
    hardwareCommandPending,
  } = useSimulation();

  const isDisconnected =
    (dataSourceMode === "hardware" && !isHardwareConnected) ||
    hardwareCommandPending;

  const activationId = useId();
  const deactivationId = useId();
  const errorId = useId();

  const [draftActivation, setDraftActivation] = useState<string | null>(null);
  const [draftDeactivation, setDraftDeactivation] = useState<string | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activationInput =
    draftActivation ?? thresholds.activationTempC.toString();
  const deactivationInput =
    draftDeactivation ?? thresholds.deactivationTempC.toString();

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDisconnected) return;
    setSavedNotice(false);

    const parsedActivation = Number.parseFloat(activationInput);
    const parsedDeactivation = Number.parseFloat(deactivationInput);

    const next = {
      activationTempC: parsedActivation,
      deactivationTempC: parsedDeactivation,
    };

    const check = validateThresholds(next);
    if (!check.valid) {
      setErrorMessage(check.error ?? "Invalid threshold configuration.");
      return;
    }

    const result = applyThresholds(next);
    if (!result.valid) {
      setErrorMessage(result.error ?? "Failed to apply thresholds.");
      return;
    }

    setErrorMessage(null);
    setDraftActivation(null);
    setDraftDeactivation(null);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleReset = () => {
    if (isDisconnected) return;
    setErrorMessage(null);
    setSavedNotice(false);
    resetThresholds();
    setDraftActivation(null);
    setDraftDeactivation(null);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleApply} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={activationId}>
                Fan Activation Threshold (°C)
              </Label>
              <Input
                id={activationId}
                type="number"
                step="0.5"
                min={MIN_THRESHOLD_C}
                max={MAX_THRESHOLD_C}
                disabled={isDisconnected}
                value={activationInput}
                onChange={(e) => {
                  setDraftActivation(e.target.value);
                  setErrorMessage(null);
                }}
                aria-invalid={errorMessage ? "true" : undefined}
                aria-describedby={errorMessage ? errorId : undefined}
              />
              <p className="text-[11px] text-ink-muted">
                Motor turns ON at or above this temperature.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={deactivationId}>
                Fan Deactivation Threshold (°C)
              </Label>
              <Input
                id={deactivationId}
                type="number"
                step="0.5"
                min={MIN_THRESHOLD_C}
                max={MAX_THRESHOLD_C}
                disabled={isDisconnected}
                value={deactivationInput}
                onChange={(e) => {
                  setDraftDeactivation(e.target.value);
                  setErrorMessage(null);
                }}
                aria-invalid={errorMessage ? "true" : undefined}
                aria-describedby={errorMessage ? errorId : undefined}
              />
              <p className="text-[11px] text-ink-muted">
                Motor turns OFF at or below this temperature (must be lower).
              </p>
            </div>
          </div>

          {errorMessage && (
            <div
              id={errorId}
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[var(--status-error)]/30 bg-[var(--status-error)]/12 px-3 py-2 text-xs text-[var(--status-error)]"
            >
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-4 w-4 shrink-0"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="rounded-xl border border-line bg-card-secondary px-3.5 py-2.5 text-xs text-ink-muted">
            <span className="font-medium text-ink">Hysteresis Deadband: </span>
            Between{" "}
            <span className="font-medium text-ink tabular-nums">
              {thresholds.deactivationTempC.toFixed(1)}°C
            </span>{" "}
            and{" "}
            <span className="font-medium text-ink tabular-nums">
              {thresholds.activationTempC.toFixed(1)}°C
            </span>
            , the fan retains its previous ON/OFF state to prevent rapid cycling.
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="submit" size="sm" disabled={isDisconnected}>
              Apply Changes
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDisconnected}
              onClick={handleReset}
            >
              Reset Defaults ({DEFAULT_THRESHOLDS.deactivationTempC}°C /{" "}
              {DEFAULT_THRESHOLDS.activationTempC}°C)
            </Button>
            {isDisconnected ? (
              <span className="text-xs text-ink-muted">
                Connect ESP32-S2 or enable Demo Mode in Settings to modify
                thresholds.
              </span>
            ) : (
              savedNotice && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] dark:text-[var(--accent-bright)]"
                >
                  <Check aria-hidden="true" className="h-3.5 w-3.5" />
                  Applied
                </span>
              )
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
