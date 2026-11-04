import React, { Suspense } from "react";
import type { Metadata } from "next";
import { AcademicChatWorkspace } from "@/components/chat/AcademicChatWorkspace";

export const metadata: Metadata = {
  title: "Chat AI Học vụ – Cán bộ học vụ | Trường Đại học Điện lực (EPU)",
  description: "Trợ lý học vụ AI hỏi đáp quy chế và tài liệu học vụ của Trường Đại học Điện lực.",
};

export default function StaffChatPage() {
  return (
    <Suspense fallback={null}>
      <AcademicChatWorkspace />
    </Suspense>
  );
}
