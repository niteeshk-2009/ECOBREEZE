"use client";

import { WifiOff } from "lucide-react";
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
  height = 320,
  defaultRange = "6h",
}: HumidityChartProps) {
  const [range, setRange] = useState<TimeRangeOption>(defaultRange);
  const { history, dataSourceMode, isHardwareConnected } = useSimulation();
  const { isDark, mounted } = useTheme();
  const isOffline = dataSourceMode === "hardware" && !isHardwareConnected;

  const visibleData = useMemo(() => {
    const selected = TIME_RANGES.find((r) => r.value === range);
    const count = selected?.points ?? 72;
    return history.slice(-count);
  }, [history, range]);

  const gridColor = isDark ? "#17304D" : "#DFEAF4";
  const axisColor = isDark ? "#9BB4D1" : "#71839B";
  const lineColor = isDark ? "#22B8F0" : "#38BDF8";
  const fillColor = isDark ? "#073C68" : "#DDEFFD";

  return (
    <Card className="h-full">
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-base">Humidity History</CardTitle>
            <CardDescription>
              DHT11 relative humidity (%) over time
            </CardDescription>
          </div>
          <div
            className="inline-flex shrink-0 self-start rounded-xl border border-line bg-card-secondary p-0.5 sm:self-auto"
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
                  "rounded-lg px-3 py-1 text-xs font-medium transition-all cursor-pointer",
                  range === option.value
                    ? "bg-nav-active text-white shadow-[0_2px_8px_rgba(21,159,239,0.28)]"
                    : "text-ink-muted hover:bg-hover hover:text-ink"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span
            aria-hidden="true"
            className="inline-block w-4 border-t-2"
            style={{ borderColor: lineColor }}
          />
          <span>Relative Humidity (%)</span>
        </div>
      </CardHeader>

      <CardContent>
        {isOffline ? (
          <div
            style={{ height }}
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card-secondary px-4 text-center"
          >
            <WifiOff
              aria-hidden="true"
              className="mb-2 h-5 w-5 text-ink-muted"
            />
            <p className="text-sm font-semibold text-ink">
              HARDWARE DISCONNECTED
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              Awaiting live DHT11 humidity telemetry from ESP32-S2.
            </p>
          </div>
        ) : visibleData.length === 0 ? (
          <div
            style={{ height }}
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card-secondary px-4 text-center"
          >
            <p className="text-sm font-semibold text-ink">
              Awaiting First DHT11 Packet
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              ESP32-S2 is connected; humidity history updates as readings arrive.
            </p>
          </div>
        ) : !mounted ? (
          <div
            style={{ height }}
            className="animate-pulse rounded-xl bg-card-secondary"
            aria-label="Loading humidity chart"
          />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleData}
                margin={{ top: 12, right: 14, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient
                    id="humiditySkyFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={fillColor}
                      stopOpacity={isDark ? 0.72 : 0.9}
                    />
                    <stop
                      offset="100%"
                      stopColor={fillColor}
                      stopOpacity={isDark ? 0.04 : 0.05}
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
                  width={42}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#0A1D38" : "#FFFFFF",
                    borderColor: isDark ? "#17304D" : "#DFEAF4",
                    borderRadius: "0.75rem",
                    color: isDark ? "#F4F8FF" : "#10213A",
                    fontSize: "12px",
                    boxShadow: isDark
                      ? "0 10px 26px rgba(1, 11, 23, 0.55)"
                      : "0 6px 20px rgba(21, 159, 239, 0.1)",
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
                  strokeWidth={2.35}
                  fill="url(#humiditySkyFill)"
                  dot={false}
                  activeDot={{ r: 4.5, fill: lineColor }}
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
