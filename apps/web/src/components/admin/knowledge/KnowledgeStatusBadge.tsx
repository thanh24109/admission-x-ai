import React from "react";
import { KnowledgeDocumentStatus } from "@/types/knowledgeDocument";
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

interface KnowledgeStatusBadgeProps {
  status: KnowledgeDocumentStatus;
  className?: string;
}

export function KnowledgeStatusBadge({ status, className }: KnowledgeStatusBadgeProps) {
  const meta = KNOWLEDGE_STATUS_META[status];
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
