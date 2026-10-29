"use client";

import React from "react";
import { Archive, FolderSync, Play, Send, Trash2, X } from "lucide-react";

interface KnowledgeBulkActionBarProps {
  selectedCount: number;
  onChangeCategory: () => void;
  onDelete: () => void;
  onClear: () => void;
  /** Bulk delete is shown only to administrators. */
  canDelete: boolean;
  /** Pipeline actions of the design; given only in demo mode, where the sample data can change. */
  onRunPipeline?: () => void;
  onSendReview?: () => void;
  onRetire?: () => void;
}

const ACTION_CLASS =
  "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#071328] text-[#0756B5] dark:text-blue-200 font-semibold hover:bg-blue-50 dark:hover:bg-blue-950 transition-colors cursor-pointer";

export function KnowledgeBulkActionBar({
  selectedCount,
  onChangeCategory,
  onDelete,
  onClear,
  canDelete,
  onRunPipeline,
  onSendReview,
  onRetire,
}: KnowledgeBulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2.5 px-4 py-2.5 bg-blue-50/90 dark:bg-blue-950/50 border-y border-blue-200/80 dark:border-blue-900/50 text-xs">
      <span className="text-sm font-semibold text-[#0756B5] dark:text-blue-200">
        Đã chọn {selectedCount.toLocaleString("vi-VN")} tài liệu
      </span>
      <span aria-hidden="true" className="w-px h-5 bg-blue-200 dark:bg-blue-900" />
      {onRunPipeline && (
        <button type="button" onClick={onRunPipeline} className={ACTION_CLASS}>
          <Play className="w-3.5 h-3.5" />
          Chạy pipeline
        </button>
      )}
      {onSendReview && (
        <button type="button" onClick={onSendReview} className={ACTION_CLASS}>
          <Send className="w-3.5 h-3.5" />
          Gửi kiểm duyệt
        </button>
      )}
      <button
        type="button"
        onClick={onChangeCategory}
        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-[#071328] text-[#0756B5] dark:text-blue-200 font-semibold hover:bg-blue-50 dark:hover:bg-blue-950 transition-colors cursor-pointer"
      >
        <FolderSync className="w-3.5 h-3.5" />
        Đổi danh mục
      </button>
      {onRetire && (
        <button
          type="button"
          onClick={onRetire}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-700 dark:text-slate-200 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Archive className="w-3.5 h-3.5" />
          Gỡ khỏi index
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-[#071328] text-rose-600 dark:text-rose-400 font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Xóa ({selectedCount.toLocaleString("vi-VN")})
        </button>
      )}
      <button
        type="button"
        onClick={onClear}
        className="ml-auto inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-[#0756B5] dark:text-blue-200 font-semibold hover:bg-blue-100/70 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
        Bỏ chọn
      </button>
    </div>
  );
}
