import React from "react";
import type { Metadata } from "next";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { StudentDashboardContent } from "@/components/candidate/dashboard/StudentDashboardContent";

export const metadata: Metadata = {
  title: "Tổng quan học vụ – Sinh viên | Trường Đại học Điện lực (EPU)",
  description:
    "Trang tổng quan học vụ và chatbot AI hỗ trợ tra cứu, giải đáp quy chế, chương trình đào tạo, học phần và học phí Trường Đại học Điện lực.",
};

export default function CandidateDashboardOverviewPage() {
  return (
    <CandidateLayout variant="dashboard">
      <StudentDashboardContent />
    </CandidateLayout>
  );
}
