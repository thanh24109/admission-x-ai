"use client";

import React from "react";
import { DashboardWelcomeHeader } from "./DashboardWelcomeHeader";
import { DashboardStatCards } from "./DashboardStatCards";
import { AcademicAIHero } from "./AcademicAIHero";
import { RecentAcademicDocumentsCard } from "./RecentAcademicDocumentsCard";
import { TrainingProgramsCard } from "./TrainingProgramsCard";
import { FeaturedCoursesCard } from "./FeaturedCoursesCard";
import { QuickAcademicServicesCard } from "./QuickAcademicServicesCard";

export function StudentDashboardContent() {
  return (
    <div className="space-y-6 sm:space-y-7 text-left pb-6">
      {/* 1. Welcome Section & Current Semester Selector */}
      <DashboardWelcomeHeader />

      {/* 2. Overview Statistics (4 KPI cards) */}
      <DashboardStatCards />

      {/* 3. Main Dashboard Row (AI Search Hero + Recently Updated Documents) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
          <AcademicAIHero />
        </div>
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col">
          <RecentAcademicDocumentsCard />
        </div>
      </div>

      {/* 4. Bottom Dashboard Row (Training Programs, Featured Courses, Quick Academic Services) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
        <div className="flex flex-col">
          <TrainingProgramsCard />
        </div>
        <div className="flex flex-col">
          <FeaturedCoursesCard />
        </div>
        <div className="md:col-span-2 lg:col-span-1 flex flex-col">
          <QuickAcademicServicesCard />
        </div>
      </div>
    </div>
  );
}
