"use client";

import React from "react";
import { FileQuestion, RotateCcw } from "lucide-react";

interface DocumentEmptyStateProps {
  searchQuery?: string;
  onResetFilters: () => void;
}

export function DocumentEmptyState({
  searchQuery,
  onResetFilters,
}: DocumentEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs">
      <div className="flex items-center justify-center w-14 h-14 rounded-full bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] mb-4 shadow-2xs">
        <FileQuestion className="w-7 h-7" />
      </div>

      <h3 className="text-base sm:text-lg font-bold text-[#07164F] dark:text-white">
        Không tìm thấy tài liệu phù hợp
      </h3>

      <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md mt-1.5 leading-relaxed">
        {searchQuery ? (
          <>
            Không có tài liệu nào khớp với từ khóa &quot;
            <span className="font-semibold text-[#07164F] dark:text-white">{searchQuery}</span>
            &quot;. Vui lòng thử từ khóa khác hoặc đặt lại bộ lọc.
          </>
        ) : (
          "Hiện chưa có tài liệu nào thuộc danh mục này. Vui lòng chọn danh mục khác hoặc đặt lại bộ lọc."
        )}
      </p>

      <button
        type="button"
        onClick={onResetFilters}
        className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs sm:text-sm font-semibold shadow-xs transition-all active:scale-95 cursor-pointer"
      >
        <RotateCcw className="w-4 h-4" />
        <span>Đặt lại bộ lọc</span>
      </button>
    </div>
  );
}
