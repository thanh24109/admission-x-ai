"use client";

import React from "react";
import { AlertCircle, FolderSearch, Plus, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { DocumentCategory } from "@/types/documentCategory";
import { CategoryRow } from "./CategoryRow";

interface CategoriesTableProps {
  categories: DocumentCategory[];
  isLoading?: boolean;
  /** Message of the last failed load; shown instead of the rows. */
  error?: string | null;
  onRetry?: () => void;
  searchQuery: string;
  onClearSearch: () => void;
  onOpenCreate: () => void;
  onEdit: (category: DocumentCategory) => void;
  onDelete: (category: DocumentCategory) => void;
}

export function CategoriesTable({
  categories,
  isLoading = false,
  error = null,
  onRetry,
  searchQuery,
  onClearSearch,
  onOpenCreate,
  onEdit,
  onDelete,
}: CategoriesTableProps) {
  if (error) {
    return (
      <div className="py-16 px-6 text-center flex flex-col items-center justify-center space-y-3" role="alert">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h4 className="text-base font-bold text-[#07164F] dark:text-white">
          Không tải được danh mục tài liệu
        </h4>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] max-w-sm">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#F1F5F9] dark:bg-[#1E293B] text-[#07164F] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#334155] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Thử lại</span>
          </button>
        )}
      </div>
    );
  }

  if (isLoading && categories.length === 0) {
    return (
      <div className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250]" aria-busy="true" aria-label="Đang tải danh mục">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="px-6 py-5 space-y-2">
            <div className="h-3.5 w-48 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  if (categories.length === 0) {
    return (
      <div className="py-16 px-6 text-center flex flex-col items-center justify-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] flex items-center justify-center">
          <FolderSearch className="w-7 h-7" />
        </div>
        <h4 className="text-base font-bold text-[#07164F] dark:text-white">
          Không tìm thấy danh mục nào
        </h4>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] max-w-sm">
          {searchQuery
            ? `Không có danh mục nào khớp với từ khóa "${searchQuery}". Vui lòng thử tìm kiếm khác.`
            : "Chưa có danh mục tài liệu nào trong hệ thống. Hãy bắt đầu bằng cách thêm danh mục đầu tiên."}
        </p>

        <div className="pt-2">
          {searchQuery ? (
            <button
              type="button"
              onClick={onClearSearch}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#F1F5F9] dark:bg-[#1E293B] text-[#07164F] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#334155] transition-colors cursor-pointer"
            >
              Xóa bộ lọc tìm kiếm
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0866F5] text-white hover:bg-[#0756B5] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm danh mục ngay</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 1. Desktop & Tablet: Standard Table View (Hidden on mobile) */}
      <div className={`hidden md:block overflow-x-auto transition-opacity ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F8FAFC] dark:bg-[#0C1B38] border-b border-[#E3ECF8] dark:border-[#1E3250] text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider select-none">
              <th scope="col" className="py-3.5 px-6">
                DANH MỤC
              </th>
              <th scope="col" className="py-3.5 px-6 w-52">
                MÃ (SLUG)
              </th>
              <th scope="col" className="py-3.5 px-6 w-36 text-center">
                SỐ TÀI LIỆU
              </th>
              <th scope="col" className="py-3.5 px-6 w-32 text-right">
                THAO TÁC
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250] bg-white dark:bg-[#0A1730]">
            {categories.map((category) => (
              <CategoryRow
                key={category.id}
                category={category}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* 2. Mobile Card-Based View (< md) */}
      <div className="block md:hidden divide-y divide-[#E3ECF8] dark:divide-[#1E3250] p-4 space-y-4">
        {categories.map((category) => (
          <div
            key={category.id}
            className="pt-4 first:pt-0 space-y-3"
          >
            {/* Row 1: Title, Document Count & Slug */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-[#07164F] dark:text-white text-sm">
                  {category.name}
                </h3>
                <span className="text-xs font-bold text-[#0866F5] dark:text-[#3B82F6] px-2 py-0.5 rounded-full bg-[#EBF3FE] dark:bg-[#122A4E] shrink-0">
                  {category.documentCount} tài liệu
                </span>
              </div>
              <span className="inline-block px-2 py-0.5 rounded font-mono text-[11px] bg-[#F1F5F9] dark:bg-[#122A4E] text-[#475569] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#1E3A8A]/30">
                {category.slug}
              </span>
            </div>

            {/* Row 2: Description */}
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              {category.description}
            </p>

            {/* Row 3: Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onEdit(category)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] text-xs font-medium"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Sửa</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(category)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FEF2F2] dark:bg-[#3B1219] text-[#EF4444] dark:text-[#F87171] text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
