"use client";

import React, { useState } from "react";
import { StaffSidebar } from "./StaffSidebar";
import { StaffHeader } from "./StaffHeader";
import { MockRouteGuard } from "@/components/auth/MockRouteGuard";

interface StaffLayoutProps {
  children: React.ReactNode;
}

export function StaffLayout({ children }: StaffLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <MockRouteGuard requiredRole="ACADEMIC_STAFF">
      <div className="bg-[#F4F9FF] dark:bg-[#071326] text-[#07164F] dark:text-[#F1F6FF] flex flex-row min-h-screen transition-colors duration-200">
        {/* Sidebar */}
        <StaffSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Main Content Container */}
        <div className="flex-1 flex flex-col min-w-0 min-h-screen overflow-x-hidden">
          {/* Header */}
          <StaffHeader
            onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          />

          {/* Page Content */}
          <main className="flex-1 p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
            {children}
          </main>
        </div>
      </div>
    </MockRouteGuard>
  );
}
