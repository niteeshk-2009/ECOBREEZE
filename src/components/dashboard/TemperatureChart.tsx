"use client";

import { WifiOff } from "lucide-react";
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
  height = 300,
  title = "Temperature History",
  description = "DHT11 ambient temperature (°C) against fan control thresholds",
}: TemperatureChartProps) {
  const [range, setRange] = useState<TimeRangeOption>("6h");
  const { history, thresholds, dataSourceMode } = useSimulation();
  const { isDark, mounted } = useTheme();

  const visibleData = useMemo(() => {
    const selected = TIME_RANGES.find((r) => r.value === range);
    const count = selected?.points ?? 72;
    return history.slice(-count);
  }, [history, range]);

  const gridColor = isDark ? "#2A3043" : "#E1E7F0";
  const axisColor = isDark ? "#A5AEC4" : "#69758D";
  const lineColor = isDark ? "#397BFF" : "#2869E8";
  const gradTop = isDark ? "#245BFF" : "#2869E8";
  const gradMid = isDark ? "#6948FF" : "#537FFF";
  const activationColor = isDark ? "#FBBF24" : "#D97706";
  const deactivationColor = isDark ? "#62B8FF" : "#168DCB";

  return (
    <Card className="h-full">
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div
            className="inline-flex self-start rounded-xl border border-line bg-card-secondary p-0.5 sm:self-auto"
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
                  "rounded-lg px-3 py-1 text-xs font-medium transition-all cursor-pointer",
                  range === option.value
                    ? "bg-gradient-brand text-white shadow-2xs"
                    : "text-ink-muted hover:text-ink"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Non-overlapping Dynamic Threshold Legend */}
        <div
          className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs"
          aria-label="Temperature threshold legend"
        >
          <div className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block w-4 border-t-2 border-dashed"
              style={{ borderColor: activationColor }}
            />
            <span className="text-ink-muted">
              Activation:{" "}
              <strong className="font-semibold text-ink tabular-nums">
                {thresholds.activationTempC.toFixed(1)}°C
              </strong>
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block w-4 border-t-2 border-dashed"
              style={{ borderColor: deactivationColor }}
            />
            <span className="text-ink-muted">
              Deactivation:{" "}
              <strong className="font-semibold text-ink tabular-nums">
                {thresholds.deactivationTempC.toFixed(1)}°C
              </strong>
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {dataSourceMode === "hardware" ? (
          <div
            style={{ height }}
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-card-secondary/70 px-4 text-center"
          >
            <WifiOff
              aria-hidden="true"
              className="mb-2 h-5 w-5 text-ink-subtle"
            />
            <p className="text-sm font-semibold text-ink">
              HARDWARE DISCONNECTED
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              Awaiting live DHT11 temperature readings from ESP32-S2. You can
              enable optional Demo Mode in Settings.
            </p>
          </div>
        ) : !mounted ? (
          <div
            style={{ height }}
            className="animate-pulse rounded-xl bg-card-secondary"
            aria-label="Loading temperature chart"
          />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={visibleData}
                margin={{ top: 12, right: 14, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="tempBlueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="0%"
                      stopColor={gradTop}
                      stopOpacity={isDark ? 0.34 : 0.22}
                    />
                    <stop
                      offset="55%"
                      stopColor={gradMid}
                      stopOpacity={isDark ? 0.14 : 0.08}
                    />
                    <stop
                      offset="100%"
                      stopColor={gradMid}
                      stopOpacity={0.0}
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
                  domain={[18, 40]}
                  tickFormatter={(v) => `${v}°C`}
                  width={44}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? "#252C40" : "#FFFFFF",
                    borderColor: isDark ? "#2A3043" : "#E1E7F0",
                    borderRadius: "0.75rem",
                    color: isDark ? "#F7F9FF" : "#141B2D",
                    fontSize: "12px",
                    boxShadow: isDark
                      ? "0 10px 28px rgba(0, 0, 0, 0.45)"
                      : "0 4px 16px rgba(20, 27, 45, 0.08)",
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
                  strokeDasharray="5 4"
                  strokeWidth={1.75}
                />
                <ReferenceLine
                  y={thresholds.deactivationTempC}
                  stroke={deactivationColor}
                  strokeDasharray="5 4"
                  strokeWidth={1.75}
                />
                <Area
                  type="monotone"
                  dataKey="temperatureC"
                  stroke={lineColor}
                  strokeWidth={2.4}
                  fill="url(#tempBlueFill)"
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
