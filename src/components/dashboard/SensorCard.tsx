"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SensorCardProps {
  title: string;
  hardwareLabel: string;
  value: string;
  unit?: string;
  statusLabel: string;
  statusVariant: BadgeProps["variant"];
  icon: LucideIcon;
  footerLeft: React.ReactNode;
  footerRight: React.ReactNode;
  accentTone?: "teal" | "cyan" | "amber" | "critical" | "neutral";
}

const ICON_TONE_CLASSES: Record<
  NonNullable<SensorCardProps["accentTone"]>,
  string
> = {
  teal: "text-[#0F766E] dark:text-[#2DD4BF] bg-[#0F766E]/10 dark:bg-[#2DD4BF]/10 border-[#0F766E]/20 dark:border-[#2DD4BF]/20",
  cyan: "text-[#0891B2] dark:text-[#38BDF8] bg-[#0891B2]/10 dark:bg-[#38BDF8]/10 border-[#0891B2]/20 dark:border-[#38BDF8]/20",
  amber:
    "text-[#D97706] dark:text-[#FBBF24] bg-[#D97706]/10 dark:bg-[#F59E0B]/10 border-[#D97706]/25 dark:border-[#F59E0B]/25",
  critical:
    "text-[#DC2626] dark:text-[#F87171] bg-[#DC2626]/10 dark:bg-[#EF4444]/10 border-[#DC2626]/25 dark:border-[#EF4444]/25",
  neutral:
    "text-ink-muted bg-elevated border-line",
};

export function SensorCard({
  title,
  hardwareLabel,
  value,
  unit,
  statusLabel,
  statusVariant,
  icon: Icon,
  footerLeft,
  footerRight,
  accentTone = "teal",
}: SensorCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="h-full"
    >
      <Card className="h-full">
        <CardContent className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                    ICON_TONE_CLASSES[accentTone]
                  )}
                >
                  <Icon aria-hidden="true" className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-ink">
                    {title}
                  </h2>
                  <p className="truncate text-xs text-ink-muted">
                    {hardwareLabel}
                  </p>
                </div>
              </div>
              <Badge variant={statusVariant} className="shrink-0">
                {statusLabel}
              </Badge>
            </div>

            <div className="mt-5 flex items-baseline gap-1.5">
              <span className="text-3xl font-semibold tracking-tight text-ink tabular-nums sm:text-[34px] leading-none">
                {value}
              </span>
              {unit && (
                <span className="text-sm font-medium text-ink-muted">
                  {unit}
                </span>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
            <div className="min-w-0 truncate">{footerLeft}</div>
            <div className="shrink-0 whitespace-nowrap">{footerRight}</div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
