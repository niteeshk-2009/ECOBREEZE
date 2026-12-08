"use client";

import React, { useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { useSimulation } from "@/hooks/useSimulation";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { config } = useSimulation();

  const isCompact = config.layoutDensity === "compact";

  return (
    <div className="flex min-h-screen bg-main text-ink">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          onOpenMobileSidebar={() => setMobileOpen(true)}
          onToggleDesktopSidebar={() => setSidebarCollapsed((c) => !c)}
        />

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            "mx-auto w-full max-w-[1440px] flex-1 outline-none",
            isCompact ? "p-3 sm:p-4 lg:p-5" : "p-4 sm:p-6 lg:p-7"
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
