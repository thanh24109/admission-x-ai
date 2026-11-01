import React from "react";
import { KnowledgeDocumentStatus, SampleStage } from "@/types/knowledgeDocument";
import { PIPELINE_STAGE_TEXT, PipelineStageKey } from "@/lib/ingestion";
import { cn } from "@/lib/utils";

interface StatusMeta {
  label: string;
  /** Explains what the status means for the chatbot, shown under the badge in lists. */
  note: string;
  badge: string;
  dot: string;
}

export const KNOWLEDGE_STATUS_META: Record<KnowledgeDocumentStatus, StatusMeta> = {
  indexed: {
    label: "Đã index",
    note: "Sẵn sàng phục vụ RAG",
    badge:
      "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40",
    dot: "bg-emerald-500",
  },
  processing: {
    label: "Đang xử lý",
    note: "Đang chạy pipeline trích xuất",
    badge:
      "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40",
    dot: "bg-blue-500 animate-pulse",
  },
  pending: {
    label: "Chờ xử lý",
    note: "Trong hàng đợi, chưa dùng để trả lời",
    badge:
      "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
    dot: "bg-amber-500",
  },
  failed: {
    label: "Lỗi",
    note: "Cần kiểm tra và xử lý lại",
    badge:
      "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40",
    dot: "bg-rose-500",
  },
};

/** Steps of the design without an API status; only sample documents have them. */
export const SAMPLE_STAGE_META: Record<SampleStage, StatusMeta> = {
  review: {
    label: "Chờ duyệt",
    note: "Chờ người duyệt của danh mục",
    badge:
      "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
    dot: "bg-amber-500",
  },
  retired: {
    label: "Ngừng sử dụng",
    note: "Đã gỡ vector, giữ file gốc",
    badge:
      "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    dot: "bg-slate-400",
  },
  attachment: {
    label: "Tệp đính kèm",
    note: "Không embedding · chatbot gửi link tải",
    badge:
      "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
    dot: "bg-slate-400",
  },
};

const PIPELINE_TONE: Record<PipelineStageKey, { badge: string; dot: string }> = {
  uploaded: { badge: "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700", dot: "bg-slate-400" },
  extracting: { badge: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40", dot: "bg-blue-500 animate-pulse" },
  needs_vlm: { badge: "bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-300 border-violet-200 dark:border-violet-800/40", dot: "bg-violet-500" },
  extraction_failed: { badge: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40", dot: "bg-rose-500" },
  needs_extraction_review: { badge: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40", dot: "bg-amber-500" },
  extraction_approved: { badge: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40", dot: "bg-blue-500" },
  needs_curation_review: { badge: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40", dot: "bg-amber-500" },
  curation_approved: { badge: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40", dot: "bg-blue-500" },
  rejected: { badge: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40", dot: "bg-rose-500" },
  indexing: { badge: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40", dot: "bg-blue-500 animate-pulse" },
  indexed: { badge: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40", dot: "bg-emerald-500" },
  index_failed: { badge: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40", dot: "bg-rose-500" },
};

/** Pipeline stages of documents from the API (lib/ingestion.ts pipelineStage). */
export const PIPELINE_STAGE_META = Object.fromEntries(
  (Object.keys(PIPELINE_TONE) as PipelineStageKey[]).map((key) => [
    key,
    { ...PIPELINE_STAGE_TEXT[key], ...PIPELINE_TONE[key] },
  ])
) as Record<PipelineStageKey, StatusMeta>;

interface KnowledgeStatusBadgeProps {
  status: KnowledgeDocumentStatus;
  /** Sample stage of the design, shown instead of the status. */
  stage?: SampleStage;
  /** Pipeline stage of a document from the API, shown instead of the status. */
  pipelineStage?: PipelineStageKey;
  className?: string;
}

export function KnowledgeStatusBadge({ status, stage, pipelineStage, className }: KnowledgeStatusBadgeProps) {
  const meta = pipelineStage
    ? PIPELINE_STAGE_META[pipelineStage]
    : stage
      ? SAMPLE_STAGE_META[stage]
      : KNOWLEDGE_STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap",
        meta.badge,
        className
      )}
    >
      <span aria-hidden="true" className={cn("w-1.5 h-1.5 rounded-full shrink-0", meta.dot)} />
      {meta.label}
    </span>
  );
}
