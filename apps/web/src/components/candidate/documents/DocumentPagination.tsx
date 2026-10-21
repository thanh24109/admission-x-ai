"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface DocumentPaginationProps {
  totalItems: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function DocumentPagination({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  className = "",
}: DocumentPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  // Generate page numbers array
  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    pages.push(i);
  }

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-[#E3ECF8] dark:border-[#1E3250] text-xs sm:text-[13px] ${className}`}
    >
      {/* 1. Left: Hiển thị 1–9 trong 32 tài liệu */}
      <div className="text-[#64748B] dark:text-[#94A3B8]">
        {totalItems > 0 ? (
          <>
            Hiển thị <span className="font-semibold text-[#07164F] dark:text-white">{startItem}–{endItem}</span> trong{" "}
            <span className="font-semibold text-[#07164F] dark:text-white">{totalItems}</span> tài liệu
          </>
        ) : (
          "Không có tài liệu nào"
        )}
      </div>

      {/* 2. Right: Pagination Buttons */}
      <div className="flex items-center gap-1 sm:gap-1.5 self-center sm:self-auto">
        {/* Previous Button */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] text-[#07164F] dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-colors font-medium cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Trước</span>
        </button>

        {/* Numeric Page Buttons */}
        {pages.map((p) => {
          const isActive = p === currentPage;

          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-[32px] h-8 px-2 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                isActive
                  ? "bg-[#0866F5] text-white shadow-xs"
                  : "bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] text-[#07164F] dark:text-slate-200 hover:bg-[#F4F8FD] dark:hover:bg-[#12223C]"
              }`}
            >
              {p}
            </button>
          );
        })}

        {/* Next Button */}
        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] text-[#07164F] dark:text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-colors font-medium cursor-pointer"
        >
          <span>Sau</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
