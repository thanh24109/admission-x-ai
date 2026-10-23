import React from "react";
import type { Metadata } from "next";
import { KnowledgeSourcesContent } from "@/components/admin/knowledge/KnowledgeSourcesContent";

export const metadata: Metadata = {
  title: "Nguồn tri thức – Quản trị | Trường Đại học Điện lực (EPU)",
  description:
    "Quản lý các tài liệu học vụ dùng để xây dựng kho tri thức cho hệ thống RAG.",
};

export default function KnowledgeDocumentsPage() {
  return <KnowledgeSourcesContent />;
}
