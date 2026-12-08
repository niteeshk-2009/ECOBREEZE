"use client";

import {
  Activity,
  AlertTriangle,
  Power,
  SlidersHorizontal,
  Thermometer,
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
  description?: string;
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
  title = "Recent Events",
  description = "Threshold transitions, motor switching, mode changes, and sensor availability",
}: EventLogProps) {
  const { events, dataSourceMode } = useSimulation();

  const visibleEvents: SystemEvent[] = events.slice(0, maxItems);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent>
        {dataSourceMode === "hardware" ? (
          <div className="flex h-36 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-elevated/50 px-4 text-center">
            <p className="text-sm font-medium text-ink">
              No Hardware Telemetry Events
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              ESP32-S2 is currently disconnected.
            </p>
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="flex h-36 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-elevated/50 px-4 text-center">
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
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-elevated text-ink-muted">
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
