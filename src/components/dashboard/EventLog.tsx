"use client";

import {
  Activity,
  AlertTriangle,
  Droplets,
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
  filterTypes?: SystemEventType[];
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
    case "liquid_changed":
      return Droplets;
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
  maxItems = 8,
  filterTypes,
  title = "Recent System Events",
  description = "Simulated threshold, motor, mode, and sensor state transitions",
}: EventLogProps) {
  const { events, dataSourceMode } = useSimulation();

  const visibleEvents: SystemEvent[] = (
    filterTypes
      ? events.filter((e) => filterTypes.includes(e.type))
      : events
  ).slice(0, maxItems);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent>
        {dataSourceMode === "hardware" ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-elevated/50 px-4 text-center">
            <p className="text-sm font-medium text-ink">
              No Hardware Telemetry Events
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              ESP32-S2 is currently disconnected.
            </p>
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-line bg-elevated/50 px-4 text-center">
            <p className="text-sm font-medium text-ink">No Events Recorded</p>
            <p className="mt-1 text-xs text-ink-muted">
              State transitions will appear here as simulation conditions change.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visibleEvents.map((event) => {
              const Icon = getEventIcon(event.type);
              return (
                <li
                  key={event.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-elevated text-ink-muted">
                      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink">
                        {event.message}
                      </p>
                      {event.detail && (
                        <p className="mt-0.5 text-[11px] text-ink-muted">
                          {event.detail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge
                      variant={SEVERITY_BADGE[event.severity]}
                      className="px-1.5 py-0 text-[10px] uppercase"
                    >
                      {event.severity}
                    </Badge>
                    <time
                      dateTime={event.timestamp}
                      className="text-[11px] text-ink-muted tabular-nums"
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
