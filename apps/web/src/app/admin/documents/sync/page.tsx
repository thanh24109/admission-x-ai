import React from "react";
import type { Metadata } from "next";
import { ProcessingQueueContent } from "@/components/admin/knowledge/queue/ProcessingQueueContent";
import { SAMPLE_PROCESSING_QUEUE } from "@/data/processingQueueMock";

export const metadata: Metadata = {
  title: "Hàng đợi xử lý – Quản trị | Trường Đại học Điện lực (EPU)",
  description: "Theo dõi các job trích xuất, phân đoạn và embedding của kho tri thức RAG.",
};

export default function ProcessingQueuePage() {
  return <ProcessingQueueContent queue={SAMPLE_PROCESSING_QUEUE} />;
}
