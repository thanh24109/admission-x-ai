"use client";

import React from "react";
import { Info, FileText, Database, Settings } from "lucide-react";
import { DocumentProcessingDetails } from "@/types/documentProcessing";
import { KnowledgeStatusBadge } from "@/components/admin/knowledge/KnowledgeStatusBadge";

interface ProcessingMetadataCardProps {
  metadata: DocumentProcessingDetails["metadata"];
  status: DocumentProcessingDetails["status"];
}

export function ProcessingMetadataCard({
  metadata,
  status,
}: ProcessingMetadataCardProps) {
  const metaRows = [
    { label: "Tên file", value: metadata.filename, highlight: true },
    { label: "Danh mục", value: metadata.categoryName },
    { label: "Định dạng", value: metadata.fileType, isBadge: true },
    { label: "Kích thước", value: metadata.fileSize },
    { label: "Số trang", value: `${metadata.pageCount} trang` },
    { label: "Ngôn ngữ", value: metadata.language },
    {
      label: "Trạng thái",
      customRender: () => (
        <div className="flex justify-end">
          <KnowledgeStatusBadge
            status={
              status === "completed"
                ? "indexed"
                : status === "running"
                ? "processing"
                : status === "failed"
                ? "failed"
                : "pending"
            }
          />
        </div>
      ),
    },
    { label: "Người tải lên", value: metadata.uploader },
    { label: "Bắt đầu xử lý", value: metadata.startedAt },
    { label: "Cập nhật cuối", value: metadata.lastUpdatedAt },
    {
      label: "Model embedding",
      value: metadata.embeddingModel,
      sub: `${metadata.embeddingDimensions} chiều (dimensions)`,
    },
    { label: "Chunk size", value: `${metadata.chunkSize} tokens` },
    { label: "Chunk overlap", value: `${metadata.chunkOverlap} tokens` },
    {
      label: "Vector collection",
      value: metadata.vectorCollection,
      isMono: true,
    },
  ];

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-[#238BFF] flex items-center justify-center">
            <Info className="w-4 h-4" />
          </div>
          <h3 className="font-extrabold text-sm sm:text-base text-[#07164F] dark:text-white">
            Thông tin chi tiết
          </h3>
        </div>
        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-medium">
          Metadata
        </span>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
        {metaRows.map((row, idx) => (
          <div
            key={idx}
            className="py-2.5 flex items-start justify-between gap-3"
          >
            <span className="text-[#64748B] dark:text-[#94A3B8] font-medium shrink-0 pt-0.5">
              {row.label}
            </span>

            {row.customRender ? (
              row.customRender()
            ) : (
              <div className="text-right min-w-0 max-w-[200px] sm:max-w-[240px]">
                {row.isBadge ? (
                  <span className="inline-block font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {row.value}
                  </span>
                ) : (
                  <span
                    className={`font-medium break-words leading-tight block ${
                      row.highlight
                        ? "font-bold text-[#07164F] dark:text-white"
                        : row.isMono
                        ? "font-mono text-[11px] text-[#0866F5] dark:text-blue-400"
                        : "text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {row.value || "Chưa có dữ liệu"}
                  </span>
                )}
                {row.sub && (
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">
                    {row.sub}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
