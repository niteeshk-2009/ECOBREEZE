"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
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
    { value: "1h", label: "1h", points: 12 },
    { value: "6h", label: "6h", points: 72 },
    { value: "24h", label: "24h", points: 288 },
  ];

interface TemperatureChartProps {
  height?: number;
  title?: string;
  description?: string;
}

export function TemperatureChart({
  height = 330,
  title = "Temperature History",
  description = "DHT11 ambient temperature (°C) with activation and deactivation thresholds",
}: TemperatureChartProps) {
  const [range, setRange] = useState<TimeRangeOption>("6h");
  const { history, thresholds, dataSourceMode } = useSimulation();
  const { isDark, mounted } = useTheme();

  const visibleData = useMemo(() => {
    const selected = TIME_RANGES.find((r) => r.value === range);
    const count = selected?.points ?? 72;
    return history.slice(-count);
  }, [history, range]);

  const gridColor = isDark ? "#1D3429" : "#DCEBE2";
  const axisColor = isDark ? "#9BB6A8" : "#527367";
  const lineColor = isDark ? "#34F5A3" : "#059669";
  const activationColor = isDark ? "#FBBF24" : "#D97706";
  const deactivationColor = isDark ? "#38DDF5" : "#0891B2";

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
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
                "rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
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
            className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-elevated/60 px-4 text-center"
          >
            <p className="text-sm font-medium text-ink">
              ESP32-S2 Hardware Disconnected
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              Temperature telemetry is unavailable while Hardware Mode is
              disconnected. Enable Demo Simulation in Settings to view simulated
              history.
            </p>
          </div>
        ) : !mounted ? (
          <div
            style={{ height }}
            className="animate-pulse rounded-lg bg-elevated"
            aria-label="Loading temperature chart"
          />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleData}
                margin={{ top: 14, right: 16, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={lineColor} stopOpacity={0.16} />
                    <stop offset="95%" stopColor={lineColor} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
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
                  minTickGap={30}
                />
                <YAxis
                  stroke={axisColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  domain={[18, 40]}
                  tickFormatter={(v) => `${v}°C`}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#16271F" : "#FFFFFF",
                    borderColor: isDark ? "#1D3429" : "#DCEBE2",
                    borderRadius: "0.5rem",
                    color: isDark ? "#F0FFF7" : "#102A23",
                    fontSize: "12px",
                    boxShadow: isDark
                      ? "0 8px 24px rgba(0, 0, 0, 0.45)"
                      : "0 4px 12px rgba(16, 42, 35, 0.08)",
                  }}
                  formatter={(value) => [
                    `${Number(value).toFixed(1)} °C`,
                    "Temperature",
                  ]}
                  labelFormatter={(label) => `Time: ${label}`}
                />
                <ReferenceLine
                  y={thresholds.activationTempC}
                  stroke={activationColor}
                  strokeDasharray="4 4"
                  label={{
                    value: `Activation ${thresholds.activationTempC}°C`,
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
                    value: `Deactivation ${thresholds.deactivationTempC}°C`,
                    position: "insideBottomRight",
                    fill: deactivationColor,
                    fontSize: 10,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="temperatureC"
                  stroke={lineColor}
                  strokeWidth={2.25}
                  fill="url(#tempFill)"
                  dot={false}
                  activeDot={{ r: 4, fill: lineColor }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
