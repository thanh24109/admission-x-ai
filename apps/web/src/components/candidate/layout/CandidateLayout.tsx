"use client";

import React, { useState } from "react";
import { CandidateSidebar } from "./CandidateSidebar";
import { CandidateTopbar } from "./CandidateTopbar";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { candidateProfile } from "@/data/candidateMockData";
import { useCandidateSidebarCollapsed } from "./useCandidateSidebar";

interface CandidateLayoutProps {
  children: React.ReactNode;
  variant?: "dashboard" | "workspace";
}

export function CandidateLayout({
  children,
  variant = "dashboard",
}: CandidateLayoutProps) {
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState(false);
  const isWorkspace = variant === "workspace";
  const { collapsed, toggle: toggleCollapsed } = useCandidateSidebarCollapsed();

  // The topbar button collapses the sidebar on desktop and opens the drawer on mobile.
  const handleToggleSidebar = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) toggleCollapsed();
    else setSidebarOpenMobile((prev) => !prev);
  };

  return (
    <RouteGuard requiredRole="CANDIDATE">
      <div
        className={`bg-[#F5F8FD] dark:bg-[#071328] text-[#10203D] dark:text-[#E2E8F0] antialiased ${
          isWorkspace ? "h-screen overflow-hidden" : "min-h-screen"
        }`}
      >
        {/* 1. Sidebar */}
        <CandidateSidebar
          isOpenOnMobile={sidebarOpenMobile}
          onCloseMobile={() => setSidebarOpenMobile(false)}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapsed}
        />

        {/* 2. Main Wrapper */}
        <div
          className={`flex flex-col transition-[padding] duration-300 ease-in-out ${
            collapsed ? "lg:pl-[72px]" : "lg:pl-[260px]"
          } ${
            isWorkspace ? "h-screen overflow-hidden" : "min-h-screen"
          }`}
        >
          {/* Topbar */}
          <CandidateTopbar
            profile={candidateProfile}
            onToggleSidebar={handleToggleSidebar}
          />

          {/* Page Content */}
          {isWorkspace ? (
            <main className="flex-1 min-h-0 overflow-hidden w-full flex flex-col">
              {children}
            </main>
          ) : (
            <main className="flex-1 p-4 md:p-6 lg:p-7 max-w-7xl w-full mx-auto space-y-6">
              {children}
            </main>
          )}
        </div>
      </div>
    </RouteGuard>
  );
}
