"use client";

import { WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { cn, formatTimestamp } from "@/lib/utils";
import type { EventSeverity, SystemEvent } from "@/types/system";

interface EventLogProps {
  maxItems?: number;
  title?: string;
}

const SEVERITY_DOT: Record<EventSeverity, string> = {
  info: "bg-[var(--accent-primary)] dark:bg-[var(--accent-bright)]",
  normal: "bg-[var(--status-success)]",
  warning: "bg-[var(--status-warning)]",
  critical: "bg-[var(--status-error)]",
};

export function EventLog({
  maxItems = 5,
  title = "Recent Events",
}: EventLogProps) {
  const { events, dataSourceMode, isHardwareConnected } = useSimulation();

  const visibleEvents: SystemEvent[] = events.slice(0, maxItems);
  const showDisconnectedEmpty =
    dataSourceMode === "hardware" &&
    !isHardwareConnected &&
    visibleEvents.length === 0;

  return (
    <Card className="flex flex-1 flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <Badge
          variant={
            dataSourceMode === "demo"
              ? "info"
              : isHardwareConnected
                ? "normal"
                : "inactive"
          }
        >
          {dataSourceMode === "demo"
            ? "Simulated"
            : isHardwareConnected
              ? "ESP32-S2 Live"
              : "Hardware"}
        </Badge>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col">
        {showDisconnectedEmpty ? (
          <div className="flex min-h-36 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card-secondary px-4 text-center">
            <WifiOff
              aria-hidden="true"
              className="mb-2 h-5 w-5 text-ink-muted"
            />
            <p className="text-sm font-semibold text-ink">
              HARDWARE DISCONNECTED
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              Awaiting actual ESP32-S2 telemetry events.
            </p>
          </div>
        ) : visibleEvents.length === 0 ? (
          <div className="flex min-h-36 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card-secondary px-4 text-center">
            <p className="text-sm font-medium text-ink">No Events Recorded</p>
            <p className="mt-1 text-xs text-ink-muted">
              Events appear when thresholds, modes, or sensor states change.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {visibleEvents.map((event) => (
              <li
                key={event.id}
                className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2 w-2 shrink-0 rounded-full",
                      SEVERITY_DOT[event.severity]
                    )}
                  />
                  <span className="truncate text-xs font-medium text-ink">
                    {event.message}
                  </span>
                </div>

                <time
                  dateTime={event.timestamp}
                  className="shrink-0 text-xs text-ink-muted tabular-nums"
                >
                  {formatTimestamp(event.timestamp)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
