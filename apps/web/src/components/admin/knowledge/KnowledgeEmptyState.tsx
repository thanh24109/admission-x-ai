"use client";

import React from "react";
import { FileQuestion, RotateCcw } from "lucide-react";

interface KnowledgeEmptyStateProps {
  onResetFilters?: () => void;
  isFiltered?: boolean;
}

export function KnowledgeEmptyState({
  onResetFilters,
  isFiltered = false,
}: KnowledgeEmptyStateProps) {
  return (
    <div className="py-12 px-4 text-center flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
        <FileQuestion className="w-7 h-7" />
      </div>
      <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
        {isFiltered
          ? "Không tìm thấy tài liệu phù hợp"
          : "Chưa có tài liệu nào trong kho tri thức"}
      </h3>
      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mt-1">
        {isFiltered
          ? "Hãy thử tìm kiếm với từ khóa khác hoặc xóa bỏ các tiêu chí lọc hiện tại."
          : "Hãy tải lên các tài liệu học vụ mới (PDF, DOCX, DOC, PPTX, XLSX, JPG, PNG) bằng nút Tải tài liệu lên."}
      </p>

      {isFiltered && onResetFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#0866F5]" />
          <span>Đặt lại bộ lọc</span>
        </button>
      )}
    </div>
  );
}
