import React from "react";
import type { Metadata } from "next";
import { FaqContent } from "@/components/admin/faq/FaqContent";

export const metadata: Metadata = {
  title: "Câu hỏi thường gặp – Cán bộ học vụ | Trường Đại học Điện lực (EPU)",
  description: "Soạn câu hỏi thường gặp và câu trả lời đã duyệt của Chat AI học vụ.",
};

export default function StaffFaqPage() {
  return <FaqContent />;
}
