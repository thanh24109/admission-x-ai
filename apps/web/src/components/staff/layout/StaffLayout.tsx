"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { StaffSidebar } from "./StaffSidebar";
import { StaffHeader } from "./StaffHeader";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { STAFF_AREA_ROLES } from "@/lib/authRoles";

interface StaffLayoutProps {
  children: React.ReactNode;
}

export function StaffLayout({ children }: StaffLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  // The chat fills the screen and scrolls inside its own columns.
  const isWorkspace = pathname?.startsWith("/staff/chat");

  return (
    <RouteGuard requiredRole={STAFF_AREA_ROLES}>
      <div
        className={`bg-[#F4F9FF] dark:bg-[#071326] text-[#07164F] dark:text-[#F1F6FF] flex flex-row transition-colors duration-200 ${
          isWorkspace ? "h-screen overflow-hidden" : "min-h-screen"
        }`}
      >
        {/* Sidebar */}
        <StaffSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Main Content Container */}
        <div
          className={`flex-1 flex flex-col min-w-0 ${
            isWorkspace ? "h-screen overflow-hidden" : "min-h-screen overflow-x-hidden"
          }`}
        >
          {/* Header */}
          <StaffHeader
            onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          />

          {/* Page Content */}
          {isWorkspace ? (
            <main className="flex-1 min-h-0 overflow-hidden w-full flex flex-col">{children}</main>
          ) : (
            <main className="flex-1 p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
              {children}
            </main>
          )}
        </div>
      </div>
    </RouteGuard>
  );
}
