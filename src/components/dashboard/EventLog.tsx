"use client";

import {
  Activity,
  AlertTriangle,
  Power,
  SlidersHorizontal,
  Thermometer,
  WifiOff,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { formatTimestamp } from "@/lib/utils";
import type { EventSeverity, SystemEvent, SystemEventType } from "@/types/system";

interface EventLogProps {
  maxItems?: number;
  title?: string;
}

const SEVERITY_BADGE: Record<EventSeverity, BadgeProps["variant"]> = {
  info: "info",
  normal: "normal",
  warning: "warning",
  critical: "critical",
};

function getEventIcon(type: SystemEventType) {
  switch (type) {
    case "threshold_crossed":
    case "threshold_cleared":
      return Thermometer;
    case "motor_on":
    case "motor_off":
      return Power;
    case "sensor_unavailable":
      return AlertTriangle;
    case "mode_changed":
    case "config_updated":
      return SlidersHorizontal;
    default:
      return Activity;
  }
}

export function EventLog({
  maxItems = 6,
  title = "Recent System Events",
}: EventLogProps) {
  const { events, dataSourceMode } = useSimulation();

  const visibleEvents: SystemEvent[] = events.slice(0, maxItems);

  return (
    <Card className="flex flex-1 flex-col">
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>
            {dataSourceMode === "demo"
              ? "Simulated threshold, motor, mode, and sensor transitions"
              : "Actual ESP32-S2 hardware telemetry events"}
          </CardDescription>
        </div>
        <Badge variant={dataSourceMode === "demo" ? "info" : "inactive"}>
          {dataSourceMode === "demo" ? "Simulated" : "Hardware"}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col">
        {dataSourceMode === "hardware" ? (
          <div className="bg-gradient-surface flex min-h-36 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line px-4 text-center">
            <WifiOff
              aria-hidden="true"
              className="mb-2 h-5 w-5 text-ink-subtle"
            />
            <p className="text-sm font-semibold text-ink">
              HARDWARE DISCONNECTED
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              No actual hardware events recorded while ESP32-S2 is offline.
            </p>
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="bg-gradient-surface flex min-h-36 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line px-4 text-center">
            <p className="text-sm font-medium text-ink">No Events Recorded</p>
            <p className="mt-1 text-xs text-ink-muted">
              Events appear when thresholds, modes, or sensor states change.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visibleEvents.map((event) => {
              const Icon = getEventIcon(event.type);
              return (
                <li
                  key={event.id}
                  className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line bg-card-secondary text-accent">
                      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-ink">
                        {event.message}
                      </p>
                      {event.detail && (
                        <p className="truncate text-[11px] text-ink-muted">
                          {event.detail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <Badge
                      variant={SEVERITY_BADGE[event.severity]}
                      className="hidden sm:inline-flex uppercase text-[10px]"
                    >
                      {event.severity}
                    </Badge>
                    <time
                      dateTime={event.timestamp}
                      className="text-xs text-ink-muted tabular-nums"
                    >
                      {formatTimestamp(event.timestamp)}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
