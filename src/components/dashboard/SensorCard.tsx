"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import React from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SensorCardProps {
  title: string;
  subtitle: string;
  value: string;
  unit?: string;
  statusLabel: string;
  statusVariant: BadgeProps["variant"];
  icon: LucideIcon;
  meta: React.ReactNode;
  accentTone?: "cyan" | "teal" | "amber" | "rose" | "slate";
}

const ICON_TONE_CLASSES: Record<
  NonNullable<SensorCardProps["accentTone"]>,
  string
> = {
  cyan: "text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
  teal: "text-teal-600 dark:text-teal-400 bg-teal-500/10 border-teal-500/20",
  amber:
    "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20",
  rose: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20",
  slate:
    "text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/20",
};

export function SensorCard({
  title,
  subtitle,
  value,
  unit,
  statusLabel,
  statusVariant,
  icon: Icon,
  meta,
  accentTone = "cyan",
}: SensorCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="h-full"
    >
      <Card className="h-full hover:border-slate-300 dark:hover:border-slate-700">
        <CardContent className="flex h-full flex-col justify-between p-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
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
                  <p className="truncate text-xs text-ink-muted">{subtitle}</p>
                </div>
              </div>
              <Badge variant={statusVariant} className="shrink-0">
                {statusLabel}
              </Badge>
            </div>

            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tracking-tight text-ink tabular-nums sm:text-3xl">
                {value}
              </span>
              {unit && (
                <span className="text-sm font-medium text-ink-muted">
                  {unit}
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
            {meta}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
