"use client";

import React from "react";
import { CheckCircle2, Loader2, Clock, AlertCircle } from "lucide-react";
import { KnowledgeDocumentStatus } from "@/types/knowledgeDocument";

interface KnowledgeStatusBadgeProps {
  status: KnowledgeDocumentStatus;
}

export function KnowledgeStatusBadge({ status }: KnowledgeStatusBadgeProps) {
  switch (status) {
    case "indexed":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Đã index</span>
        </span>
      );
    case "processing":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/40">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>Đang xử lý</span>
        </span>
      );
    case "pending":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Chờ xử lý</span>
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Có lỗi</span>
        </span>
      );
  }
}
