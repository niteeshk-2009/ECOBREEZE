"use client";

import { ChevronLeft, ChevronRight, Cpu, Fan, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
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
  const { providerStatus, dataSourceMode } = useSimulation();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav aria-label="Primary" className="flex-1 px-3 py-4">
      <ul className="space-y-1">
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
                  "group relative flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-elevated text-ink border border-line"
                    : "text-ink-muted hover:bg-elevated/60 hover:text-ink border border-transparent",
                  isCollapsed && "justify-center px-2"
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-accent"
                  />
                )}
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "h-4.5 w-4.5 shrink-0 transition-colors",
                    isActive
                      ? "text-accent"
                      : "text-ink-muted group-hover:text-ink"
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

  const renderControllerFooter = (isCollapsed: boolean) => (
    <div className="border-t border-line p-3">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-lg border border-line bg-elevated/70 px-3 py-2.5",
          isCollapsed && "justify-center px-2"
        )}
      >
        <Cpu
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0",
            dataSourceMode === "demo" ? "text-accent" : "text-ink-muted"
          )}
        />
        {!isCollapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-ink">
              ESP32-S2 Target
            </p>
            <p className="truncate text-[11px] text-ink-muted">
              {providerStatus.statusLabel}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className={cn(
          "hidden lg:flex lg:flex-col lg:shrink-0 border-r border-line bg-sidebar transition-[width] duration-200 ease-out",
          collapsed ? "lg:w-[76px]" : "lg:w-64"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-line px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md py-1"
            aria-label="SMART FAN Home"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-accent">
              <Fan aria-hidden="true" className="h-4.5 w-4.5" />
            </div>
            {!collapsed && (
              <div className="leading-tight">
                <span className="block text-sm font-semibold tracking-wider text-ink">
                  SMART FAN
                </span>
                <span className="block text-[10px] font-medium uppercase tracking-widest text-ink-muted">
                  Thermal Control
                </span>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-elevated hover:text-ink transition-colors cursor-pointer"
            >
              <ChevronLeft aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-elevated text-ink-muted hover:text-ink transition-colors cursor-pointer"
            >
              <ChevronRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}

        {renderNavLinks(collapsed)}
        {renderControllerFooter(collapsed)}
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
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-line bg-sidebar shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <Link
                href="/"
                onClick={onCloseMobile}
                className="flex items-center gap-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-elevated text-accent">
                  <Fan aria-hidden="true" className="h-4.5 w-4.5" />
                </div>
                <div className="leading-tight">
                  <span className="block text-sm font-semibold tracking-wider text-ink">
                    SMART FAN
                  </span>
                  <span className="block text-[10px] font-medium uppercase tracking-widest text-ink-muted">
                    Thermal Control
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-elevated hover:text-ink cursor-pointer"
              >
                <X aria-hidden="true" className="h-4.5 w-4.5" />
              </button>
            </div>
            {renderNavLinks(false)}
            {renderControllerFooter(false)}
          </aside>
        </div>
      )}
    </>
  );
}
