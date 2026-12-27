"use client";

import React from "react";
import { Search, X, RotateCcw } from "lucide-react";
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
  /** Type and validity filters of the design; only sample documents have those fields. */
  withSampleFilters?: boolean;
}

const SELECT_CLASS =
  "w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer";

/** Search, category, format and sort controls of the documents table (status lives in the tabs). */
export function KnowledgeFilters({
  filters,
  categories,
  onFilterChange,
  onResetFilters,
  isFiltered,
  withSampleFilters = false,
}: KnowledgeFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 p-4">
      <div className="relative flex-[3_1_260px]">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={filters.search}
          onChange={(e) => onFilterChange({ search: e.target.value })}
          placeholder="Tìm theo tiêu đề, tên tệp, mô tả, từ khóa..."
          aria-label="Tìm kiếm tài liệu"
          className="w-full h-10 pl-9 pr-8 text-xs sm:text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all"
        />
        {filters.search && (
          <button
            type="button"
            onClick={() => onFilterChange({ search: "" })}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            aria-label="Xóa tìm kiếm"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-[1_1_160px]">
        <select
          value={filters.category}
          onChange={(e) => onFilterChange({ category: e.target.value })}
          aria-label="Danh mục"
          className={SELECT_CLASS}
        >
          <option value="all">Danh mục: Tất cả</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-[1_1_150px]">
        <select
          value={filters.fileType}
          onChange={(e) => onFilterChange({ fileType: e.target.value })}
          aria-label="Định dạng"
          className={SELECT_CLASS}
        >
          <option value="all">Định dạng: Tất cả</option>
          <option value="pdf">PDF</option>
          <option value="docx">DOCX</option>
          <option value="doc">DOC</option>
          <option value="pptx">PPTX</option>
          <option value="xlsx">XLSX</option>
          <option value="jpg">JPG</option>
          <option value="png">PNG</option>
        </select>
      </div>

      {!withSampleFilters && (
        <>
          <div className="flex-[1_1_170px]">
            <select
              value={filters.origin ?? "all"}
              onChange={(e) => onFilterChange({ origin: e.target.value })}
              aria-label="Nguồn"
              className={SELECT_CLASS}
            >
              <option value="all">Nguồn: Tất cả</option>
              <option value="epu_corpus">Kho văn bản EPU</option>
              <option value="upload">Tải lên trên web</option>
            </select>
          </div>
          <div className="flex-[1_1_170px]">
            <select
              value={filters.documentValidity ?? "all"}
              onChange={(e) => onFilterChange({ documentValidity: e.target.value })}
              aria-label="Hiệu lực"
              className={SELECT_CLASS}
            >
              <option value="all">Hiệu lực: Tất cả</option>
              <option value="in_force">Còn hiệu lực</option>
              <option value="transitional">Chuyển tiếp</option>
              <option value="to_verify">Cần kiểm tra</option>
              <option value="superseded">Hết hiệu lực</option>
            </select>
          </div>
        </>
      )}

      {withSampleFilters && (
        <>
          <div className="flex-[1_1_170px]">
            <select
              value={filters.docType ?? "all"}
              onChange={(e) => onFilterChange({ docType: e.target.value })}
              aria-label="Loại văn bản"
              className={SELECT_CLASS}
            >
              <option value="all">Loại: Tất cả</option>
              <option value="decision">Quyết định / Quy định</option>
              <option value="notice">Thông báo</option>
              <option value="form">Biểu mẫu</option>
              <option value="other">Hướng dẫn &amp; khác</option>
            </select>
          </div>
          <div className="flex-[1_1_170px]">
            <select
              value={filters.validity ?? "all"}
              onChange={(e) => onFilterChange({ validity: e.target.value })}
              aria-label="Hiệu lực"
              className={SELECT_CLASS}
            >
              <option value="all">Hiệu lực: Tất cả</option>
              <option value="valid">Còn hiệu lực</option>
              <option value="expiring">Sắp hết (≤14 ngày)</option>
              <option value="expired">Đã hết hiệu lực</option>
            </select>
          </div>
        </>
      )}

      <div className="flex-[1_1_160px]">
        <select
          value={filters.sortBy}
          onChange={(e) => onFilterChange({ sortBy: e.target.value as KnowledgeSortOption })}
          aria-label="Sắp xếp"
          className={SELECT_CLASS}
        >
          <option value="newest">{withSampleFilters ? "Cập nhật mới nhất" : "Mới nhất"}</option>
          {withSampleFilters && <option value="expiring">Sắp hết hiệu lực</option>}
          <option value="oldest">Cũ nhất</option>
          <option value="name_asc">Tên A–Z</option>
          <option value="name_desc">Tên Z–A</option>
          <option value="size_asc">Kích thước tăng dần</option>
          <option value="size_desc">Kích thước giảm dần</option>
        </select>
      </div>

      {isFiltered && (
        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl text-xs font-semibold text-[#0866F5] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Đặt lại
        </button>
      )}
    </div>
  );
}
