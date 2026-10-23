import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { AcademicChatWorkspace } from "@/components/chat/AcademicChatWorkspace";

export const metadata: Metadata = {
  title: "Chatbot Hỏi đáp Tài liệu Học vụ – Sinh viên | Trường Đại học Điện lực (EPU)",
  description:
    "Trợ lý AI hỏi đáp tài liệu học vụ, quy chế đào tạo, học phí và thủ tục hành chính sinh viên Trường Đại học Điện lực.",
};

export default function CandidateWorkspacePage() {
  return (
    <CandidateLayout variant="workspace">
      <Suspense fallback={null}>
        <AcademicChatWorkspace />
      </Suspense>
    </CandidateLayout>
  );
}
