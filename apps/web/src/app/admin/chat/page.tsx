import React, { Suspense } from "react";
import type { Metadata } from "next";
import { AcademicChatWorkspace } from "@/components/chat/AcademicChatWorkspace";

export const metadata: Metadata = {
  title: "Chat AI Học vụ (Kiểm thử) – Quản trị viên | Trường Đại học Điện lực (EPU)",
  description:
    "Môi trường kiểm thử chatbot AI học vụ dành cho quản trị viên Trường Đại học Điện lực. Thử nghiệm hỏi đáp quy chế, trích dẫn tài liệu và đánh giá chất lượng phản hồi của trợ lý Ebot.",
};

export default function AdminChatPage() {
  return (
    <Suspense fallback={null}>
      <AcademicChatWorkspace />
    </Suspense>
  );
}
