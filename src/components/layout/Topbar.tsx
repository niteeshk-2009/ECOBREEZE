"use client";

import { Menu, Moon, PanelLeft, Sun, WifiOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { EcoBreezeLogo } from "@/components/brand/EcoBreezeLogo";
import { getPageTitle } from "@/components/layout/nav-items";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSimulation } from "@/hooks/useSimulation";
import { useTheme } from "@/hooks/useTheme";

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
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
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

        <div className="flex items-center gap-2">
          {dataSourceMode === "demo" && (
            <Badge variant="info" className="font-semibold tracking-wide">
              DEMO
            </Badge>
          )}

          <Badge variant="inactive" className="hidden sm:inline-flex">
            <WifiOff aria-hidden="true" className="h-3 w-3" />
            <span>Hardware: Disconnected</span>
          </Badge>

          <Button
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={
              mounted
                ? isDark
                  ? "Switch to light theme"
                  : "Switch to dark theme"
                : "Toggle color theme"
            }
          >
            {mounted ? (
              isDark ? (
                <Sun aria-hidden="true" className="h-4 w-4 text-[#FBBF24]" />
              ) : (
                <Moon aria-hidden="true" className="h-4 w-4 text-[#102A23]" />
              )
            ) : (
              <Moon aria-hidden="true" className="h-4 w-4 text-[#102A23]" />
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}
