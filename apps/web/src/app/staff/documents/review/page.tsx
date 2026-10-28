import React, { Suspense } from "react";
import type { Metadata } from "next";
import { documentDetailService } from "@/services/documentDetailService";
import { DocumentDetailClient } from "@/app/admin/documents/[id]/DocumentDetailClient";

export const metadata: Metadata = {
  title: "Kiểm duyệt tài liệu học vụ | Cán bộ học vụ EPU",
  description: "Kiểm tra chất lượng trích xuất, OCR và phê duyệt tài liệu học vụ.",
};

export default async function StaffDocumentReviewPage() {
  const doc =
    (await documentDetailService.getDocument("kdoc-14")) ||
    (await documentDetailService.getDocument("kdoc-13"))!;

  const pipeline = await documentDetailService.getPipeline(doc.id);
  const processing = await documentDetailService.getProcessingDetails(
    doc.id,
    doc
  );
  const chunks = await documentDetailService.getDocumentChunks(
    doc.id,
    doc.filename
  );

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-4 rounded-xl flex items-center justify-between text-xs">
        <div>
          <span className="font-bold text-amber-800 dark:text-amber-300">
            Không gian kiểm duyệt tài liệu (Dành cho Cán bộ học vụ)
          </span>
          <p className="text-slate-600 dark:text-slate-300 mt-0.5">
            Kiểm tra bản trích xuất Markdown, cảnh báo OCR và đối chiếu chunk trước khi xác nhận phê duyệt vào kho tri thức RAG.
          </p>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="p-12 text-center text-xs text-slate-400">
            Đang tải dữ liệu kiểm duyệt tài liệu...
          </div>
        }
      >
        <DocumentDetailClient
          document={doc}
          pipeline={pipeline}
          initialProcessing={processing}
          initialChunks={chunks}
          initialTab="processing"
        />
      </Suspense>
    </div>
  );
}

