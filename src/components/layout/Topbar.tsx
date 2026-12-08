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

  const isDarkActive = !mounted || isDark;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-topbar/95 backdrop-blur-sm">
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

        {/* Right: Hardware connection state + Far-right horizontal pill Light/Dark toggle */}
        <div className="flex items-center gap-3">
          {dataSourceMode === "demo" ? (
            <Badge variant="info" className="font-medium">
              Demo Simulation Active
            </Badge>
          ) : (
            <Badge variant="inactive">
              <WifiOff aria-hidden="true" className="h-3 w-3" />
              <span className="hidden sm:inline">Hardware: Disconnected</span>
              <span className="sm:hidden">Disconnected</span>
            </Badge>
          )}

          {/* Horizontal pill-shaped Sun/Moon Theme Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isDarkActive}
            onClick={toggleTheme}
            aria-label={
              isDarkActive ? "Switch to light mode" : "Switch to dark mode"
            }
            className="relative inline-flex h-8.5 w-[66px] shrink-0 items-center rounded-full border border-line bg-card-secondary p-0.5 transition-colors hover:border-electric/60 cursor-pointer"
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-0.5 left-0.5 h-7 w-[30px] rounded-full bg-gradient-brand shadow-[0_2px_10px_rgba(40,100,255,0.45)] transition-transform duration-200 ease-out",
                isDarkActive ? "translate-x-[30px]" : "translate-x-0"
              )}
            />
            <span className="relative z-10 flex w-full items-center justify-between px-1.5">
              <Sun
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5 transition-colors duration-200",
                  !isDarkActive ? "text-white" : "text-ink-muted"
                )}
              />
              <Moon
                aria-hidden="true"
                className={cn(
                  "h-3.5 w-3.5 transition-colors duration-200",
                  isDarkActive ? "text-white" : "text-ink-muted"
                )}
              />
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
