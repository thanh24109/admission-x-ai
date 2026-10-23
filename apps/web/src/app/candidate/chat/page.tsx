import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import { AcademicChatWorkspace } from "@/components/chat/AcademicChatWorkspace";

export const metadata: Metadata = {
  title: "Chat AI Học vụ – Sinh viên | Trường Đại học Điện lực (EPU)",
  description:
    "Trợ lý học vụ AI thông minh hỗ trợ giải đáp trực tiếp quy chế đào tạo, học phần, điểm chuẩn, học phí tại Trường Đại học Điện lực.",
};

export default function CandidateChatPage() {
  return (
    <CandidateLayout variant="workspace">
      <Suspense fallback={null}>
        <AcademicChatWorkspace />
      </Suspense>
    </CandidateLayout>
  );
}
