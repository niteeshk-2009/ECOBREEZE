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
  accentTone?: "blue" | "cyan" | "amber" | "critical" | "neutral";
  activeGlow?: boolean;
}

const ICON_TONE_CLASSES: Record<
  NonNullable<SensorCardProps["accentTone"]>,
  string
> = {
  blue: "text-[#2864E8] dark:text-[#65A9FF] bg-[#2864E8]/10 dark:bg-[#2864FF]/18 border-[#2864E8]/20 dark:border-[#377BFF]/35",
  cyan: "text-[#168DCB] dark:text-[#55C7FF] bg-[#168DCB]/10 dark:bg-[#55C7FF]/16 border-[#168DCB]/20 dark:border-[#55C7FF]/35",
  amber:
    "text-[#D97706] dark:text-[#FBBF24] bg-[#D97706]/10 dark:bg-[#F59E0B]/15 border-[#D97706]/25 dark:border-[#F59E0B]/35",
  critical:
    "text-[#DC2626] dark:text-[#FB7185] bg-[#DC2626]/10 dark:bg-[#F43F5E]/15 border-[#DC2626]/25 dark:border-[#F43F5E]/35",
  neutral: "text-ink-muted bg-card-secondary border-line",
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
  accentTone = "blue",
  activeGlow = false,
}: SensorCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="h-full"
    >
      <Card
        className={cn(
          "h-full hover:border-[#2864E8]/40 dark:hover:border-[#377BFF]/50 dark:hover:shadow-[inset_0_1px_0_rgba(101,169,255,0.14),0_12px_32px_rgba(3,6,14,0.55)]",
          activeGlow &&
            "border-[#2864E8]/45 dark:border-[#377BFF]/55 dark:shadow-[inset_0_1px_0_rgba(101,169,255,0.18),0_0_24px_rgba(40,100,255,0.18)]"
        )}
      >
        <CardContent className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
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
              <span className="text-3xl font-semibold leading-none tracking-tight text-ink tabular-nums sm:text-[34px]">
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
