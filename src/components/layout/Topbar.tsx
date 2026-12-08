"use client";

import {
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  WifiOff,
} from "lucide-react";
import { usePathname } from "next/navigation";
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
  const {
    dataSourceMode,
    providerStatus,
    isRunning,
    pauseSimulation,
    resumeSimulation,
    resetSimulation,
  } = useSimulation();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-sidebar/95 backdrop-blur-xs">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {/* Mobile menu trigger */}
          <Button
            variant="outline"
            size="icon"
            onClick={onOpenMobileSidebar}
            aria-label="Open navigation menu"
            className="lg:hidden"
          >
            <Menu aria-hidden="true" className="h-4.5 w-4.5" />
          </Button>

          {/* Desktop sidebar toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={onToggleDesktopSidebar}
            aria-label="Toggle sidebar width"
            className="hidden lg:inline-flex"
          >
            <Menu aria-hidden="true" className="h-4.5 w-4.5" />
          </Button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent lg:hidden">
                SMART FAN
              </span>
              <span className="text-xs text-ink-muted lg:hidden" aria-hidden="true">
                /
              </span>
              <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Connection / Demo Mode Status Indicator */}
          <Badge
            variant={dataSourceMode === "demo" ? "info" : "inactive"}
            className="whitespace-nowrap py-1"
          >
            {dataSourceMode === "demo" ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-cyan-500 dark:bg-cyan-400"
                />
                <span>{providerStatus.statusLabel}</span>
              </>
            ) : (
              <>
                <WifiOff aria-hidden="true" className="h-3.5 w-3.5" />
                <span>{providerStatus.statusLabel}</span>
              </>
            )}
          </Badge>

          {/* Simulation controls when in Demo Mode */}
          {dataSourceMode === "demo" && (
            <div
              className="flex items-center rounded-lg border border-line bg-elevated p-0.5"
              role="group"
              aria-label="Demo simulation controls"
            >
              <button
                type="button"
                onClick={isRunning ? pauseSimulation : resumeSimulation}
                aria-label={isRunning ? "Pause simulation" : "Resume simulation"}
                className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-ink hover:bg-card transition-colors cursor-pointer"
              >
                {isRunning ? (
                  <>
                    <Pause aria-hidden="true" className="h-3.5 w-3.5 text-amber-500" />
                    <span className="hidden sm:inline">Pause</span>
                  </>
                ) : (
                  <>
                    <Play aria-hidden="true" className="h-3.5 w-3.5 text-emerald-500" />
                    <span className="hidden sm:inline">Resume</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetSimulation}
                aria-label="Reset demonstration values"
                className="inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-ink-muted hover:bg-card hover:text-ink transition-colors cursor-pointer"
              >
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          )}

          {/* Theme toggle */}
          <Button
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={
              mounted
                ? isDark
                  ? "Switch to light mode"
                  : "Switch to dark mode"
                : "Toggle color theme"
            }
          >
            {mounted ? (
              isDark ? (
                <Sun aria-hidden="true" className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon aria-hidden="true" className="h-4 w-4 text-slate-700" />
              )
            ) : (
              <Sun aria-hidden="true" className="h-4 w-4" />
            )}
          </Button>
        </div>
      </div>

      {/* Persistent unobtrusive Demo Mode banner */}
      <div className="flex items-center justify-between border-t border-line bg-elevated/70 px-4 py-1 text-[11px] font-medium tracking-wider text-ink-muted sm:px-6">
        <span className="uppercase">
          {dataSourceMode === "demo"
            ? "DEMO MODE — SIMULATED SENSOR DATA"
            : "HARDWARE MODE — ESP32-S2 DISCONNECTED"}
        </span>
        <span className="hidden sm:inline tabular-nums">
          {dataSourceMode === "demo"
            ? isRunning
              ? "Stream: Active (2.5s interval)"
              : "Stream: Paused"
            : "Awaiting physical ESP32-S2 telemetry"}
        </span>
      </div>
    </header>
  );
}
