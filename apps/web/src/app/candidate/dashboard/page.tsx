import React from "react";
import type { Metadata } from "next";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { CandidateWelcomeHeader } from "@/components/candidate/dashboard/CandidateWelcomeHeader";
import { CandidateStatCards } from "@/components/candidate/dashboard/CandidateStatCards";
import { ExploreProgramsHero } from "@/components/candidate/dashboard/ExploreProgramsHero";
import { AdmissionTimelineCard } from "@/components/candidate/dashboard/AdmissionTimelineCard";
import { InterestedMajorsCard } from "@/components/candidate/dashboard/InterestedMajorsCard";
import { RecentSupportTicketsCard } from "@/components/candidate/dashboard/RecentSupportTicketsCard";
import { UsefulDocumentsCard } from "@/components/candidate/dashboard/UsefulDocumentsCard";
import { AIChatCTA } from "@/components/candidate/dashboard/AIChatCTA";
import {
  candidateProfile,
  candidateStats,
  admissionMilestones,
  interestedMajors,
  recentSupportTickets,
  usefulDocuments,
} from "@/data/candidateMockData";

export const metadata: Metadata = {
  title: "Tổng quan học vụ & Tuyển sinh – Sinh viên | Trường Đại học Điện lực (EPU)",
  description:
    "Bảng thông tin tổng quan học vụ và xét tuyển dành cho sinh viên Trường Đại học Điện lực.",
};

export default function CandidateDashboardOverviewPage() {
  return (
    <CandidateLayout variant="dashboard">
      {/* 1. Welcome Header */}
      <CandidateWelcomeHeader
        name={candidateProfile.name}
        activeCycle={candidateProfile.activeCycle}
      />

      {/* 2. Five KPI Stat Cards */}
      <CandidateStatCards stats={candidateStats} />

      {/* 3. Hero Exploration & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 xl:col-span-7 flex">
          <div className="w-full">
            <ExploreProgramsHero />
          </div>
        </div>
        <div className="lg:col-span-5 xl:col-span-5 flex">
          <div className="w-full">
            <AdmissionTimelineCard milestones={admissionMilestones} />
          </div>
        </div>
      </div>

      {/* 4. Three Lower Equal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <InterestedMajorsCard majors={interestedMajors} />
        <RecentSupportTicketsCard tickets={recentSupportTickets} />
        <UsefulDocumentsCard documents={usefulDocuments} />
      </div>

      {/* 5. Bottom AI Chat Call-to-action */}
      <AIChatCTA />
    </CandidateLayout>
  );
}
