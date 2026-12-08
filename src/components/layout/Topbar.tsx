"use client";

import { Menu, Moon, PanelLeft, Sun, WifiOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { EcoBreezeLogo } from "@/components/brand/EcoBreezeLogo";
import { getPageTitle } from "@/components/layout/nav-items";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSimulation } from "@/hooks/useSimulation";
import { useTheme } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

interface TopbarProps {
  onOpenMobileSidebar: () => void;
  onToggleDesktopSidebar: () => void;
}

export function Topbar({
  onOpenMobileSidebar,
  onToggleDesktopSidebar,
}: TopbarProps) {
  const pathname = usePathname();
  const pageTitle = getPageTitle(pathname);
  const { isDark, mounted, toggleTheme } = useTheme();
  const { dataSourceMode } = useSimulation();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-topbar/95 backdrop-blur-xs">
      <div className="flex h-15 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Mobile menu trigger */}
          <Button
            variant="ghost"
            size="icon"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu aria-hidden="true" className="h-4.5 w-4.5" />
          </Button>

          {/* Desktop sidebar collapse/expand toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleDesktopSidebar}
            aria-label="Toggle sidebar"
            className="hidden lg:inline-flex"
          >
            <PanelLeft aria-hidden="true" className="h-4 w-4" />
          </Button>

          <div className="flex min-w-0 items-center gap-2">
            <EcoBreezeLogo className="h-4.5 w-4.5 shrink-0 lg:hidden" />
            <span className="text-xs font-semibold tracking-wider text-ink lg:hidden">
              ECOBREEZE
            </span>
            <span
              className="text-xs text-ink-muted lg:hidden"
              aria-hidden="true"
            >
              /
            </span>
            <span className="truncate text-sm font-medium text-ink">
              {pageTitle}
            </span>
          </div>
        </div>

        {/* Right: Hardware connection status + Prominent Light/Dark toggle */}
        <div className="flex items-center gap-2.5">
          {dataSourceMode === "demo" ? (
            <Badge variant="info" className="font-semibold tracking-wide">
              DEMO — Simulated
            </Badge>
          ) : (
            <Badge variant="inactive">
              <WifiOff aria-hidden="true" className="h-3 w-3" />
              <span className="hidden xs:inline sm:inline">
                Hardware: Disconnected
              </span>
            </Badge>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              mounted
                ? isDark
                  ? "Switch to light mode"
                  : "Switch to dark mode"
                : "Toggle color theme"
            }
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-card-secondary px-3 text-xs font-medium text-ink transition-all hover:border-accent/50 hover:bg-elevated cursor-pointer"
          >
            <span className="relative flex h-4 w-4 items-center justify-center">
              <Sun
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 text-[#FBBF24] transition-all duration-200",
                  mounted && isDark
                    ? "scale-100 rotate-0 opacity-100"
                    : "scale-0 -rotate-90 opacity-0 absolute"
                )}
              />
              <Moon
                aria-hidden="true"
                className={cn(
                  "h-4 w-4 text-[#2869E8] transition-all duration-200",
                  !mounted || !isDark
                    ? "scale-100 rotate-0 opacity-100"
                    : "scale-0 rotate-90 opacity-0 absolute"
                )}
              />
            </span>
            <span className="hidden sm:inline">
              {mounted ? (isDark ? "Dark" : "Light") : "Theme"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
