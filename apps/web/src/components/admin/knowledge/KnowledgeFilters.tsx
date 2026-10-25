"use client";

import React from "react";
import { Search, X, Filter } from "lucide-react";
import {
  CategoryOption,
  KnowledgeFilterState,
  KnowledgeSortOption,
} from "@/types/knowledgeDocument";

interface KnowledgeFiltersProps {
  filters: KnowledgeFilterState;
  categories: CategoryOption[];
  onFilterChange: (newFilters: Partial<KnowledgeFilterState>) => void;
  onResetFilters: () => void;
  isFiltered: boolean;
}

export function KnowledgeFilters({
  filters,
  categories,
  onFilterChange,
  onResetFilters,
  isFiltered,
}: KnowledgeFiltersProps) {
  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-4 sm:p-5 shadow-xs transition-colors space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
        {/* 1. Search Input (Span 4) */}
        <div className="lg:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onFilterChange({ search: e.target.value })}
            placeholder="Tìm theo tiêu đề, tên tệp, mô tả, từ khóa..."
            aria-label="Tìm kiếm tài liệu"
            className="w-full h-10 pl-9 pr-8 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onFilterChange({ search: "" })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              title="Xóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 2. Category Filter (Span 2) */}
        <div className="lg:col-span-2">
          <select
            value={filters.category}
            onChange={(e) => onFilterChange({ category: e.target.value })}
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer"
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {/* 3. File Type Filter (Span 2) */}
        <div className="lg:col-span-2">
          <select
            value={filters.fileType}
            onChange={(e) => onFilterChange({ fileType: e.target.value })}
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer"
          >
            <option value="all">Tất cả định dạng</option>
            <option value="pdf">PDF</option>
            <option value="docx">DOCX</option>
            <option value="doc">DOC</option>
            <option value="pptx">PPTX</option>
            <option value="xlsx">XLSX</option>
            <option value="jpg">JPG</option>
            <option value="png">PNG</option>
          </select>
        </div>

        {/* 4. Status Filter (Span 2) */}
        <div className="lg:col-span-2">
          <select
            value={filters.status}
            onChange={(e) => onFilterChange({ status: e.target.value })}
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="indexed">Đã index</option>
            <option value="processing">Đang xử lý</option>
            <option value="pending">Chờ xử lý</option>
            <option value="failed">Có lỗi</option>
          </select>
        </div>

        {/* 5. Sort By (Span 2) */}
        <div className="lg:col-span-2">
          <select
            value={filters.sortBy}
            onChange={(e) =>
              onFilterChange({ sortBy: e.target.value as KnowledgeSortOption })
            }
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer"
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="name_asc">Tên A–Z</option>
            <option value="name_desc">Tên Z–A</option>
            <option value="size_asc">Kích thước tăng dần</option>
            <option value="size_desc">Kích thước giảm dần</option>
          </select>
        </div>
      </div>

      {/* Active Filter Indicator & Reset */}
      {isFiltered && (
        <div className="flex items-center justify-between pt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#0866F5]" />
            <span>Đang áp dụng bộ lọc</span>
          </div>
          <button
            type="button"
            onClick={onResetFilters}
            className="text-[#0866F5] dark:text-blue-400 hover:underline font-medium cursor-pointer"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      )}
    </div>
  );
}
