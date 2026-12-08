import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-tight whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-line bg-elevated text-ink",
        normal:
          "border-[#059669]/25 bg-[#059669]/10 text-[#059669] dark:border-[#34F5A3]/35 dark:bg-[#34F5A3]/12 dark:text-[#34F5A3]",
        warning:
          "border-[#D97706]/30 bg-[#D97706]/10 text-[#B45309] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/12 dark:text-[#FBBF24]",
        critical:
          "border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] dark:border-[#FB7185]/35 dark:bg-[#FB7185]/12 dark:text-[#FB7185]",
        inactive:
          "border-line bg-elevated text-ink-muted",
        info:
          "border-[#0891B2]/25 bg-[#0891B2]/10 text-[#0891B2] dark:border-[#67E8F9]/35 dark:bg-[#67E8F9]/12 dark:text-[#67E8F9]",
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
