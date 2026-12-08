import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-medium tracking-tight whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-line bg-elevated text-ink",
        brand:
          "border-transparent bg-gradient-brand text-white shadow-[0_2px_12px_rgba(40,117,255,0.34)]",
        normal:
          "border-[#3563FF]/25 bg-[#3563FF]/10 text-[#3563FF] dark:border-[#397BFF]/40 dark:bg-[#397BFF]/18 dark:text-[#65A9FF]",
        warning:
          "border-[#D97706]/30 bg-[#D97706]/10 text-[#B45309] dark:border-[#F59E0B]/35 dark:bg-[#F59E0B]/15 dark:text-[#FBBF24]",
        critical:
          "border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] dark:border-[#F43F5E]/35 dark:bg-[#F43F5E]/15 dark:text-[#FB7185]",
        inactive:
          "border-line bg-card-secondary text-ink-muted",
        info:
          "border-[#36A9F5]/30 bg-[#36A9F5]/12 text-[#168DCB] dark:border-[#39B8FF]/35 dark:bg-[#39B8FF]/15 dark:text-[#39B8FF]",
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
