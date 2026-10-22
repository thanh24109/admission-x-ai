import React from "react";
import type { Metadata } from "next";
import { CategoriesContent } from "@/components/admin/documents/categories/CategoriesContent";

export const metadata: Metadata = {
  title: "Danh mục tài liệu – Quản trị | Trường Đại học Điện lực (EPU)",
  description:
    "Quản lý danh mục tài liệu học vụ phục vụ hệ thống Chatbot hỏi đáp RAG Trường Đại học Điện lực.",
};

export default function DocumentCategoriesPage() {
  return <CategoriesContent />;
}
