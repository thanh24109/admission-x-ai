"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { AdminSidebar } from "./AdminSidebar";
import { AdminHeader } from "./AdminHeader";
import { MockRouteGuard } from "@/components/auth/MockRouteGuard";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  const isWorkspace = pathname?.startsWith("/admin/chat");

  return (
    <MockRouteGuard requiredRole="ADMIN">
      <div
        className={`bg-[#F4F9FF] dark:bg-[#071326] text-[#07164F] dark:text-[#F1F6FF] flex flex-row transition-colors duration-200 ${
          isWorkspace ? "h-screen overflow-hidden" : "min-h-screen"
        }`}
      >
        {/* Sidebar */}
        <AdminSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Main Container */}
        <div
          className={`flex-1 flex flex-col min-w-0 ${
            isWorkspace
              ? "h-screen overflow-hidden"
              : "min-h-screen overflow-x-hidden"
          }`}
        >
          {/* Sticky Header */}
          <AdminHeader
            onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          />

          {/* Content Area */}
          {isWorkspace ? (
            <main className="flex-1 min-h-0 overflow-hidden w-full flex flex-col">
              {children}
            </main>
          ) : (
            <main className="flex-1 p-6 lg:p-8 max-w-[1600px] w-full mx-auto space-y-6">
              {children}
            </main>
          )}
        </div>
      </div>
    </MockRouteGuard>
  );
}
