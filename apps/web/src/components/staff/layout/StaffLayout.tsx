"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { StaffSidebar } from "./StaffSidebar";
import { StaffHeader } from "./StaffHeader";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { STAFF_AREA_ROLES, isTicketOnlyRole } from "@/lib/authRoles";
import { useAuth } from "@/lib/authContext";

/** Pages a ticket-only role (Trung tâm CNTT) may open in the staff area. */
function allowedForTicketOnly(pathname: string): boolean {
  return pathname.startsWith("/staff/tickets") || pathname.startsWith("/staff/chat");
}

interface StaffLayoutProps {
  children: React.ReactNode;
}

export function StaffLayout({ children }: StaffLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = usePathname();
  // The chat fills the screen and scrolls inside its own columns.
  const isWorkspace = pathname?.startsWith("/staff/chat");
  const { user } = useAuth();
  const router = useRouter();
  const blocked = isTicketOnlyRole(user?.role) && !allowedForTicketOnly(pathname ?? "");

  useEffect(() => {
    if (blocked) router.replace("/staff/tickets");
  }, [blocked, router]);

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
              {blocked ? null : children}
            </main>
          )}
        </div>
      </div>
    </RouteGuard>
  );
}
