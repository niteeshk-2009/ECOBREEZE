"use client";

import {
  AlertTriangle,
  Menu,
  Moon,
  PanelLeft,
  RefreshCw,
  Sun,
  Wifi,
  WifiOff,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { EcoBreezeLogo } from "@/components/brand/EcoBreezeLogo";
import { WifiConnectionModal } from "@/components/hardware/WifiConnectionModal";
import { getPageTitle } from "@/components/layout/nav-items";
import { badgeVariants } from "@/components/ui/badge";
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
  const {
    dataSourceMode,
    hardwareConnectionState,
    connectedDevice,
    openWifiModal,
  } = useSimulation();

  // Default Light before mount matches defaultTheme="light" without hydration flash
  const isDarkActive = mounted ? isDark : false;

  const getHardwarePillProps = () => {
    if (dataSourceMode === "demo") {
      return {
        variant: "info" as const,
        icon: WifiOff,
        desktopLabel: "Demo Mode (Simulated)",
        mobileLabel: "Demo Mode",
        spinning: false,
      };
    }

    switch (hardwareConnectionState) {
      case "connected":
        return {
          variant: "normal" as const,
          icon: Wifi,
          desktopLabel: connectedDevice
            ? `Wi-Fi: ${connectedDevice.deviceName}`
            : "Hardware: Connected",
          mobileLabel: "Connected",
          spinning: false,
        };
      case "discovering":
        return {
          variant: "info" as const,
          icon: RefreshCw,
          desktopLabel: "Wi-Fi: Discovering...",
          mobileLabel: "Discovering...",
          spinning: true,
        };
      case "connecting":
        return {
          variant: "info" as const,
          icon: RefreshCw,
          desktopLabel: "Wi-Fi: Connecting...",
          mobileLabel: "Connecting...",
          spinning: true,
        };
      case "reconnecting":
        return {
          variant: "warning" as const,
          icon: RefreshCw,
          desktopLabel: "Wi-Fi: Reconnecting...",
          mobileLabel: "Reconnecting...",
          spinning: true,
        };
      case "error":
        return {
          variant: "critical" as const,
          icon: AlertTriangle,
          desktopLabel: "Hardware: Connection Error",
          mobileLabel: "Conn. Error",
          spinning: false,
        };
      default:
        return {
          variant: "inactive" as const,
          icon: WifiOff,
          desktopLabel: "Hardware: Disconnected",
          mobileLabel: "Disconnected",
          spinning: false,
        };
    }
  };

  const pill = getHardwarePillProps();
  const PillIcon = pill.icon;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-topbar/95 backdrop-blur-xs">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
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
              <PanelLeft aria-hidden="true" className="h-4.5 w-4.5" />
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
              <span className="truncate text-sm font-semibold text-ink sm:text-base">
                {pageTitle}
              </span>
            </div>
          </div>

          {/* Right: Upgraded single Hardware Wi-Fi Manager trigger + Sun/Moon pill */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={openWifiModal}
              aria-label="Open ECOBREEZE Wi-Fi Connection Manager"
              className={cn(
                badgeVariants({ variant: pill.variant }),
                "cursor-pointer transition-all hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/60"
              )}
            >
              <PillIcon
                aria-hidden="true"
                className={cn("h-3 w-3", pill.spinning && "animate-spin")}
              />
              <span className="hidden sm:inline">{pill.desktopLabel}</span>
              <span className="sm:hidden">{pill.mobileLabel}</span>
            </button>

            {/* Segmented Two-Position Pill Toggle: Sun LEFT (Light) | Moon RIGHT (Dark) */}
            <button
              type="button"
              role="switch"
              aria-checked={isDarkActive}
              onClick={toggleTheme}
              aria-label={
                isDarkActive ? "Switch to light mode" : "Switch to dark mode"
              }
              className="relative inline-flex h-8.5 w-[68px] shrink-0 items-center rounded-full border border-line bg-card-secondary p-0.5 transition-colors hover:border-accent/60 cursor-pointer"
            >
              {/* Active circular blue thumb: Left (0px) in Light Mode, Right (32px) in Dark Mode */}
              <span
                aria-hidden="true"
                className={cn(
                  "bg-nav-active absolute top-0.5 left-0.5 h-7 w-7 rounded-full shadow-[0_2px_8px_rgba(21,159,239,0.4)] transition-transform duration-250 ease-out",
                  isDarkActive ? "translate-x-[32px]" : "translate-x-0"
                )}
              />
              <span className="relative z-10 flex w-full items-center justify-between px-1.5">
                <Sun
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 transition-colors duration-250",
                    !isDarkActive ? "text-white" : "text-ink-muted"
                  )}
                />
                <Moon
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 transition-colors duration-250",
                    isDarkActive ? "text-white" : "text-ink-muted"
                  )}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      <WifiConnectionModal />
    </>
  );
}
