"use client";

import { ChevronLeft, Cpu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { EcoBreezeLogo } from "@/components/brand/EcoBreezeLogo";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const { dataSourceMode } = useSimulation();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav aria-label="Primary" className="relative z-10 flex-1 px-3 py-4">
      <ul className="space-y-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onCloseMobile}
                aria-current={isActive ? "page" : undefined}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  "group relative flex min-h-10.5 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-all",
                  isActive
                    ? "bg-nav-active text-white shadow-[0_6px_18px_rgba(21,159,239,0.3)] dark:shadow-[0_6px_20px_rgba(22,142,234,0.32)]"
                    : "text-ink-muted hover:bg-hover hover:text-[var(--accent-primary)]",
                  isCollapsed && "justify-center px-2"
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "h-4.5 w-4.5 shrink-0 transition-colors",
                    isActive
                      ? "text-white"
                      : "text-ink-muted group-hover:text-[var(--accent-primary)]"
                  )}
                />
                {!isCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  const renderFooter = (isCollapsed: boolean) => (
    <div className="relative z-10 border-t border-line p-3">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-xl border border-line bg-card-secondary px-3 py-2.5",
          isCollapsed && "justify-center px-1.5"
        )}
        title={
          isCollapsed
            ? `ESP32-S2: ${dataSourceMode === "demo" ? "Demo Simulated" : "Disconnected"}`
            : undefined
        }
      >
        <Cpu aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ink">ESP32-S2</p>
            <p className="truncate text-[11px] text-ink-muted">
              {dataSourceMode === "demo" ? "Demo Simulated" : "Disconnected"}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderBottomWave = () => (
    <svg
      viewBox="0 0 240 80"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-20 w-full opacity-45 dark:opacity-35"
      preserveAspectRatio="none"
    >
      <path
        d="M0 44C45 24 95 62 150 38C188 22 218 32 240 24V80H0V44Z"
        fill="var(--chart-fill-hex)"
      />
      <path
        d="M0 58C55 40 112 72 175 48C205 37 226 44 240 40V80H0V58Z"
        fill="var(--accent-primary)"
        fillOpacity="0.08"
      />
    </svg>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={cn(
          "relative hidden overflow-hidden lg:flex lg:flex-col lg:shrink-0 border-r border-line bg-sidebar transition-[width] duration-200 ease-out",
          collapsed ? "lg:w-[72px]" : "lg:w-64"
        )}
      >
        {!collapsed && renderBottomWave()}

        <div
          className={cn(
            "relative z-10 flex h-16 items-center border-b border-line px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-3 rounded-md py-1"
            aria-label="ECOBREEZE Home"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-card-secondary">
              <EcoBreezeLogo className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="leading-none">
                <span className="block text-sm font-semibold tracking-wider text-ink">
                  ECOBREEZE
                </span>
                <span className="mt-1 block text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                  SMART COOLING
                </span>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink transition-colors cursor-pointer"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>

        {renderNavLinks(collapsed)}
        {renderFooter(collapsed)}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#010B17]/75 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col overflow-hidden border-r border-line bg-sidebar shadow-2xl">
            {renderBottomWave()}
            <div className="relative z-10 flex h-16 items-center justify-between border-b border-line px-4">
              <Link
                href="/"
                onClick={onCloseMobile}
                className="flex items-center gap-3"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-card-secondary">
                  <EcoBreezeLogo className="h-5 w-5" />
                </div>
                <div className="leading-none">
                  <span className="block text-sm font-semibold tracking-wider text-ink">
                    ECOBREEZE
                  </span>
                  <span className="mt-1 block text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                    SMART COOLING
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-hover hover:text-ink cursor-pointer"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(false)}
            {renderFooter(false)}
          </aside>
        </div>
      )}
    </>
  );
}
