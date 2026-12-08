"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useSimulation } from "@/hooks/useSimulation";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";
import type { TimeRangeOption } from "@/types/sensor";

const TIME_RANGES: { value: TimeRangeOption; label: string; points: number }[] =
  [
    { value: "1h", label: "1 Hour", points: 12 },
    { value: "6h", label: "6 Hours", points: 72 },
    { value: "24h", label: "24 Hours", points: 288 },
  ];

interface TemperatureChartProps {
  height?: number;
  title?: string;
  description?: string;
}

export function TemperatureChart({
  height = 300,
  title = "Temperature History (DHT11)",
  description = "Simulated ambient temperature (°C) against fan activation and deactivation thresholds",
}: TemperatureChartProps) {
  const [range, setRange] = useState<TimeRangeOption>("6h");
  const { history, thresholds, dataSourceMode } = useSimulation();
  const { isDark, mounted } = useTheme();

  const visibleData = useMemo(() => {
    const selected = TIME_RANGES.find((r) => r.value === range);
    const count = selected?.points ?? 72;
    return history.slice(-count);
  }, [history, range]);

  const gridColor = isDark ? "rgba(148, 163, 184, 0.12)" : "#E2E8F0";
  const axisColor = isDark ? "#94A3B8" : "#64748B";
  const lineColor = isDark ? "#22D3EE" : "#0891B2";
  const activationColor = isDark ? "#F59E0B" : "#D97706";
  const deactivationColor = isDark ? "#14B8A6" : "#0D9488";

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div
          className="inline-flex self-start rounded-lg border border-line bg-elevated p-0.5 sm:self-auto"
          role="group"
          aria-label="Temperature chart time range"
        >
          {TIME_RANGES.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setRange(option.value)}
              aria-pressed={range === option.value}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer",
                range === option.value
                  ? "bg-card text-ink shadow-2xs border border-line"
                  : "text-ink-muted hover:text-ink border border-transparent"
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent>
        {dataSourceMode === "hardware" ? (
          <div
            style={{ height }}
            className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-elevated/50 px-4 text-center"
          >
            <p className="text-sm font-medium text-ink">
              ESP32-S2 Hardware Disconnected
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              Temperature telemetry is unavailable while Hardware Mode is
              disconnected. Switch back to Demo Mode in System Settings to view
              simulated charts.
            </p>
          </div>
        ) : !mounted ? (
          <div
            style={{ height }}
            className="animate-pulse rounded-lg bg-elevated/60"
            aria-label="Loading temperature chart"
          />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={visibleData}
                margin={{ top: 12, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridColor}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  stroke={axisColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={{ stroke: gridColor }}
                  minTickGap={28}
                  label={{
                    value: "Time",
                    position: "insideBottomRight",
                    offset: -4,
                    fill: axisColor,
                    fontSize: 11,
                  }}
                />
                <YAxis
                  stroke={axisColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  domain={[18, 40]}
                  tickFormatter={(v) => `${v}°`}
                  width={38}
                  label={{
                    value: "°C",
                    position: "insideTopLeft",
                    offset: -4,
                    fill: axisColor,
                    fontSize: 11,
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#1B293B" : "#FFFFFF",
                    borderColor: isDark ? "rgba(148,163,184,0.22)" : "#E2E8F0",
                    borderRadius: "0.5rem",
                    color: isDark ? "#F1F5F9" : "#172033",
                    fontSize: "12px",
                  }}
                  formatter={(value) => [
                    `${Number(value).toFixed(1)} °C`,
                    "Temperature (Sim)",
                  ]}
                  labelFormatter={(label) => `Time: ${label}`}
                />
                <ReferenceLine
                  y={thresholds.activationTempC}
                  stroke={activationColor}
                  strokeDasharray="4 4"
                  label={{
                    value: `ON ${thresholds.activationTempC}°C`,
                    position: "insideTopRight",
                    fill: activationColor,
                    fontSize: 10,
                  }}
                />
                <ReferenceLine
                  y={thresholds.deactivationTempC}
                  stroke={deactivationColor}
                  strokeDasharray="4 4"
                  label={{
                    value: `OFF ${thresholds.deactivationTempC}°C`,
                    position: "insideBottomRight",
                    fill: deactivationColor,
                    fontSize: 10,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="temperatureC"
                  stroke={lineColor}
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{ r: 4, fill: lineColor }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
