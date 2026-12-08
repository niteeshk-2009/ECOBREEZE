"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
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

interface HumidityChartProps {
  height?: number;
  defaultRange?: TimeRangeOption;
}

export function HumidityChart({
  height = 280,
  defaultRange = "6h",
}: HumidityChartProps) {
  const [range, setRange] = useState<TimeRangeOption>(defaultRange);
  const { history, dataSourceMode } = useSimulation();
  const { isDark, mounted } = useTheme();

  const visibleData = useMemo(() => {
    const selected = TIME_RANGES.find((r) => r.value === range);
    const count = selected?.points ?? 72;
    return history.slice(-count);
  }, [history, range]);

  const gridColor = isDark ? "#294536" : "#DCEBE2";
  const axisColor = isDark ? "#B0CDBB" : "#527367";
  const lineColor = isDark ? "#67E8F9" : "#0891B2";

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="min-w-0">
          <CardTitle className="text-base">Humidity Trend</CardTitle>
          <CardDescription>
            DHT11 relative humidity (%) over time
          </CardDescription>
        </div>
        <div
          className="inline-flex shrink-0 rounded-lg border border-line bg-elevated p-0.5"
          role="group"
          aria-label="Humidity chart time range"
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
                  : "text-ink-muted hover:bg-hover/60 hover:text-ink border border-transparent"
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
              Humidity Telemetry Unavailable
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              DHT11 sensor is disconnected in Hardware Mode.
            </p>
          </div>
        ) : !mounted ? (
          <div
            style={{ height }}
            className="animate-pulse rounded-lg bg-elevated"
            aria-label="Loading humidity chart"
          />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleData}
                margin={{ top: 12, right: 14, left: 0, bottom: 6 }}
              >
                <defs>
                  <linearGradient id="humidityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={lineColor}
                      stopOpacity={isDark ? 0.22 : 0.16}
                    />
                    <stop
                      offset="95%"
                      stopColor={lineColor}
                      stopOpacity={isDark ? 0.02 : 0.0}
                    />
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
                  domain={[25, 90]}
                  tickFormatter={(v) => `${v}%`}
                  width={40}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#1C3325" : "#FFFFFF",
                    borderColor: isDark ? "#294536" : "#DCEBE2",
                    borderRadius: "0.5rem",
                    color: isDark ? "#F0FFF7" : "#102A23",
                    fontSize: "12px",
                    boxShadow: isDark
                      ? "0 8px 24px rgba(0, 0, 0, 0.45)"
                      : "0 4px 12px rgba(16, 42, 35, 0.08)",
                  }}
                  formatter={(value) => [
                    `${Number(value).toFixed(1)} %`,
                    "Humidity",
                  ]}
                  labelFormatter={(label) => `Time: ${label}`}
                />
                <Area
                  type="monotone"
                  dataKey="humidityPercent"
                  stroke={lineColor}
                  strokeWidth={2.2}
                  fill="url(#humidityFill)"
                  dot={false}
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
