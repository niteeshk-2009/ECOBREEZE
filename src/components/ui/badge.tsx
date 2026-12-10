import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-medium tracking-tight whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-line bg-elevated text-ink",
        brand:
          "border-transparent bg-nav-active text-white shadow-[0_2px_10px_rgba(21,159,239,0.28)]",
        normal:
          "border-[var(--status-success)]/30 bg-[var(--status-success)]/12 text-[var(--status-success)]",
        warning:
          "border-[var(--status-warning)]/30 bg-[var(--status-warning)]/12 text-[#B45309] dark:text-[var(--status-warning)]",
        critical:
          "border-[var(--status-error)]/30 bg-[var(--status-error)]/12 text-[var(--status-error)]",
        inactive:
          "border-line bg-card-secondary text-ink-muted",
        info:
          "border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] dark:text-[var(--accent-bright)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
