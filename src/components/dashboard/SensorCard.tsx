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
  blue: "text-[var(--accent-primary)] dark:text-[var(--accent-bright)] bg-[var(--accent-primary)]/12 border-[var(--accent-primary)]/25",
  cyan: "text-[var(--accent-primary)] dark:text-[var(--accent-secondary)] bg-[var(--accent-secondary)]/14 border-[var(--accent-secondary)]/28",
  amber:
    "text-[#D97706] dark:text-[var(--status-warning)] bg-[var(--status-warning)]/12 border-[var(--status-warning)]/30",
  critical:
    "text-[var(--status-error)] bg-[var(--status-error)]/12 border-[var(--status-error)]/30",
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
        className="pointer-events-none absolute right-2 bottom-6 h-24 w-24 text-[var(--accent-primary)] opacity-[0.07] dark:text-[var(--accent-bright)] dark:opacity-[0.09]"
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
        className="pointer-events-none absolute right-2 bottom-6 h-24 w-24 text-[var(--accent-primary)] opacity-[0.07] dark:text-[var(--accent-bright)] dark:opacity-[0.09]"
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
      className="pointer-events-none absolute right-2 bottom-6 h-24 w-24 text-[var(--accent-primary)] opacity-[0.07] dark:text-[var(--accent-bright)] dark:opacity-[0.09]"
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
          "relative h-full overflow-hidden hover:border-[var(--accent-primary)]/45",
          activeGlow &&
            "border-[var(--accent-primary)]/50 dark:shadow-[inset_0_1px_0_rgba(34,184,240,0.16),0_0_20px_rgba(22,142,234,0.16)]"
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
