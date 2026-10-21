import React from "react";
import type { Metadata } from "next";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { DocumentLibraryPage } from "@/components/candidate/documents/DocumentLibraryPage";

export const metadata: Metadata = {
  title: "Thư viện tài liệu học vụ – Sinh viên | Trường Đại học Điện lực (EPU)",
  description:
    "Thư viện tài liệu học vụ chính thức của Trường Đại học Điện lực: quy chế đào tạo, học phí, lịch học, lịch thi, thủ tục hành chính và biểu mẫu sinh viên.",
};

export default function CandidateDocumentsPage() {
  return (
    <CandidateLayout variant="dashboard">
      <DocumentLibraryPage />
    </CandidateLayout>
  );
}
