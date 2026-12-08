"use client";

import { WifiOff } from "lucide-react";
import {
  Bar,
  BarChart,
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
import { useTheme } from "@/hooks/useTheme";
import type { DailyRuntimePoint } from "@/types/history";
import type { DataSourceMode } from "@/types/system";

interface DailyRuntimeChartProps {
  data: DailyRuntimePoint[];
  dataSourceMode: DataSourceMode;
  totalCycles: number;
  height?: number;
}

export function DailyRuntimeChart({
  data,
  dataSourceMode,
  totalCycles,
  height = 270,
}: DailyRuntimeChartProps) {
  const { isDark, mounted } = useTheme();

  const gridColor = isDark ? "#17304D" : "#DFEAF4";
  const axisColor = isDark ? "#9BB4D1" : "#71839B";
  const barColor = isDark ? "#12A8EC" : "#159FEF";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Daily Fan Runtime</CardTitle>
        <CardDescription>
          Total operating duration (minutes per day) for the selected date range
        </CardDescription>
      </CardHeader>

      <CardContent>
        {dataSourceMode === "hardware" && totalCycles === 0 ? (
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
              No actual ESP32-S2 runtime cycles recorded yet. Daily runtime
              charts populate automatically from connected hardware events or
              when Demo Mode is enabled in Settings.
            </p>
          </div>
        ) : !mounted ? (
          <div
            style={{ height }}
            className="animate-pulse rounded-xl bg-card-secondary"
            aria-label="Loading daily runtime chart"
          />
        ) : (
          <div style={{ width: "100%", height }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 12, right: 14, left: 0, bottom: 8 }}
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
                  minTickGap={20}
                />
                <YAxis
                  stroke={axisColor}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}m`}
                  width={42}
                />
                <Tooltip
                  cursor={{
                    fill: isDark
                      ? "rgba(22, 142, 234, 0.1)"
                      : "rgba(21, 159, 239, 0.08)",
                  }}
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
                  formatter={(value, _name, item) => [
                    `${Number(value).toFixed(1)} min (${item?.payload?.cycles ?? 0} cycle${item?.payload?.cycles === 1 ? "" : "s"})`,
                    "Runtime",
                  ]}
                />
                <Bar
                  dataKey="runtimeMinutes"
                  fill={barColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
