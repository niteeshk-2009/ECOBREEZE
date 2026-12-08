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
  watermarkKind?: "temperature" | "humidity" | "fan";
}

const ICON_TONE_CLASSES: Record<
  NonNullable<SensorCardProps["accentTone"]>,
  string
> = {
  blue: "text-[#3563FF] dark:text-[#65A9FF] bg-[#3563FF]/10 dark:bg-[#397BFF]/18 border-[#3563FF]/20 dark:border-[#397BFF]/35",
  cyan: "text-[#2499E8] dark:text-[#39B8FF] bg-[#36A9F5]/12 dark:bg-[#39B8FF]/16 border-[#36A9F5]/25 dark:border-[#39B8FF]/35",
  amber:
    "text-[#D97706] dark:text-[#FBBF24] bg-[#D97706]/10 dark:bg-[#F59E0B]/15 border-[#D97706]/25 dark:border-[#F59E0B]/35",
  critical:
    "text-[#DC2626] dark:text-[#FB7185] bg-[#DC2626]/10 dark:bg-[#F43F5E]/15 border-[#DC2626]/25 dark:border-[#F43F5E]/35",
  neutral: "text-ink-muted bg-card-secondary border-line",
};

function CardWatermark({
  kind,
}: {
  kind: NonNullable<SensorCardProps["watermarkKind"]>;
}) {
  if (kind === "temperature") {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-2 bottom-7 h-24 w-24 text-[#3563FF] opacity-[0.06] dark:text-[#39B8FF] dark:opacity-[0.08]"
      >
        <path
          d="M48 16v42m0 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24Zm-8-30h16m-16 12h12"
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M14 64c8-10 16-10 24 0s16 10 24 0 16-10 20-4"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === "humidity") {
    return (
      <svg
        viewBox="0 0 96 96"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-2 bottom-7 h-24 w-24 text-[#2499E8] opacity-[0.065] dark:text-[#39B8FF] dark:opacity-[0.085]"
      >
        <path
          d="M48 14C48 14 24 41 24 58a24 24 0 0 0 48 0C72 41 48 14 48 14Z"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path
          d="M36 60c4 5 12 7 18 3"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute right-2 bottom-7 h-24 w-24 text-[#3563FF] opacity-[0.06] dark:text-[#397BFF] dark:opacity-[0.08]"
    >
      <circle cx="48" cy="48" r="10" stroke="currentColor" strokeWidth="4.5" />
      <path
        d="M48 38C48 22 60 14 68 20c7 5 1 20-12 24m2 4c16 0 24 12 18 20-5 7-20 1-24-12m-4 2c0 16-12 24-20 18-7-5-1-20 12-24m-2-4C22 48 14 36 20 28c5-7 20-1 24 12"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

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
  watermarkKind,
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
          "relative h-full overflow-hidden hover:border-[#3563FF]/40 dark:hover:border-[#397BFF]/50 dark:hover:shadow-[inset_0_1px_0_rgba(57,184,255,0.14),0_14px_34px_rgba(4,8,20,0.58)]",
          activeGlow &&
            "border-[#3563FF]/45 dark:border-[#397BFF]/55 dark:shadow-[inset_0_1px_0_rgba(57,184,255,0.18),0_0_24px_rgba(57,123,255,0.2)]"
        )}
      >
        {watermarkKind && <CardWatermark kind={watermarkKind} />}

        <CardContent className="relative z-10 flex h-full flex-col justify-between p-5">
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
