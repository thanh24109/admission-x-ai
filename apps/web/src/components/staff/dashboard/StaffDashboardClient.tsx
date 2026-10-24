"use client";

import React from "react";
import { StaffWelcomeHeader } from "./StaffWelcomeHeader";
import { StaffStatCards } from "./StaffStatCards";
import { StaffProcessingTrendChart } from "./StaffProcessingTrendChart";
import { StaffCategoryDonutChart } from "./StaffCategoryDonutChart";
import { StaffPendingDocsCard } from "./StaffPendingDocsCard";
import { StaffStudentQuestionsCard } from "./StaffStudentQuestionsCard";
import { StaffQuickActionsCard } from "./StaffQuickActionsCard";
import { StaffRecentActivitiesCard } from "./StaffRecentActivitiesCard";

export function StaffDashboardClient() {
  return (
    <div className="space-y-6 w-full pb-8">
      {/* 1. Welcome & Active Semester */}
      <StaffWelcomeHeader />

      {/* 2. Five KPI Cards */}
      <StaffStatCards />

      {/* 3. Charts Row: Processing Trend (Area) + Category Distribution (Donut) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 xl:col-span-8">
          <StaffProcessingTrendChart />
        </div>
        <div className="lg:col-span-5 xl:col-span-4">
          <StaffCategoryDonutChart />
        </div>
      </div>

      {/* 4. Three Bottom Panels: Pending Docs + Student Questions + Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        <StaffPendingDocsCard />
        <StaffStudentQuestionsCard />
        <StaffQuickActionsCard />
      </div>

      {/* 5. Recent Activities */}
      <StaffRecentActivitiesCard />
    </div>
  );
}
