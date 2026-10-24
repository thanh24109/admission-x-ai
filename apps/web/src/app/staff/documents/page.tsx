import React from "react";
import type { Metadata } from "next";
import { KnowledgeSourcesContent } from "@/components/admin/knowledge/KnowledgeSourcesContent";

export const metadata: Metadata = {
  title: "Kho tài liệu học vụ | Cán bộ học vụ EPU",
  description: "Quản lý và cập nhật tài liệu học vụ theo phân công đơn vị.",
};

export default function StaffDocumentsPage() {
  return <KnowledgeSourcesContent />;
}
