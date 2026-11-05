import React from "react";
import type { Metadata } from "next";
import { ProcessingQueueView } from "@/components/admin/knowledge/queue/ProcessingQueueView";

export const metadata: Metadata = {
  title: "Hàng đợi xử lý – Quản trị | Trường Đại học Điện lực (EPU)",
  description: "Theo dõi các job trích xuất, phân đoạn và embedding của kho tri thức RAG.",
};

export default function ProcessingQueuePage() {
  return <ProcessingQueueView />;
}
