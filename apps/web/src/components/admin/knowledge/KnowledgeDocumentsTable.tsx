"use client";

import React, { useRef, useEffect } from "react";
import { Trash2, FolderSync, X, AlertCircle, RotateCw } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { KnowledgeDocumentRow } from "./KnowledgeDocumentRow";
import { KnowledgeEmptyState } from "./KnowledgeEmptyState";

interface KnowledgeDocumentsTableProps {
  documents: KnowledgeDocument[];
  selectedIds: string[];
  onSelectAllPage: (selected: boolean) => void;
  onSelectRow: (id: string, selected: boolean) => void;
  onClearSelection: () => void;
  onBulkChangeCategory: () => void;
  onBulkDelete: () => void;
  onPreview: (doc: KnowledgeDocument) => void;
  onDownload: (doc: KnowledgeDocument) => void;
  onEdit: (doc: KnowledgeDocument) => void;
  onChangeCategory: (doc: KnowledgeDocument) => void;
  onDelete: (doc: KnowledgeDocument) => void;
  onReprocess: (doc: KnowledgeDocument) => void;
  onResetFilters: () => void;
  isFiltered: boolean;
  /** Bulk delete is shown only to administrators. */
  canDelete?: boolean;
  isLoading?: boolean;
  /** Message of the last failed load; shown instead of the rows. */
  error?: string | null;
  onRetry?: () => void;
}

export function KnowledgeDocumentsTable({
  documents,
  selectedIds,
  onSelectAllPage,
  onSelectRow,
  onClearSelection,
  onBulkChangeCategory,
  onBulkDelete,
  onPreview,
  onDownload,
  onEdit,
  onChangeCategory,
  onDelete,
  onReprocess,
  onResetFilters,
  isFiltered,
  canDelete = true,
  isLoading = false,
  error = null,
  onRetry,
}: KnowledgeDocumentsTableProps) {
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  const allPageSelected =
    documents.length > 0 &&
    documents.every((doc) => selectedIds.includes(doc.id));
  const somePageSelected =
    documents.some((doc) => selectedIds.includes(doc.id)) && !allPageSelected;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = somePageSelected;
    }
  }, [somePageSelected]);

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs overflow-hidden transition-colors">
      {/* Bulk Action Bar (Hiển thị khi có ít nhất 1 tài liệu được chọn) */}
      {selectedIds.length > 0 && (
        <div className="bg-blue-50/90 dark:bg-blue-950/60 border-b border-blue-200/80 dark:border-blue-900/50 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#07164F] dark:text-blue-200">
              Đã chọn {selectedIds.length} tài liệu
            </span>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[#64748B] hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Bỏ chọn</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBulkChangeCategory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium transition-colors cursor-pointer"
            >
              <FolderSync className="w-3.5 h-3.5 text-amber-500" />
              <span>Đổi danh mục</span>
            </button>

            {canDelete && (
              <button
                type="button"
                onClick={onBulkDelete}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa ({selectedIds.length})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Table */}
      <div
        className={`overflow-x-auto transition-opacity ${isLoading && documents.length > 0 ? "opacity-60" : ""}`}
        aria-busy={isLoading}
      >
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50/70 dark:bg-[#071328]/60 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider select-none">
              <th className="p-4 w-10 text-center">
                <input
                  ref={headerCheckboxRef}
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={(e) => onSelectAllPage(e.target.checked)}
                  aria-label="Chọn tất cả tài liệu trên trang này"
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-[#0866F5] focus:ring-[#0866F5] cursor-pointer accent-[#0866F5]"
                />
              </th>
              <th className="py-3.5 px-3">Tài liệu</th>
              <th className="py-3.5 px-3">Danh mục</th>
              <th className="py-3.5 px-3">Định dạng</th>
              <th className="py-3.5 px-3">Kích thước</th>
              <th className="py-3.5 px-3">Trạng thái</th>
              <th className="py-3.5 px-3">Ngày tải lên</th>
              <th className="py-3.5 px-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {error ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center">
                  <div role="alert" className="inline-flex flex-col items-center gap-3">
                    <p className="flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </p>
                    {onRetry && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Thử lại</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : isLoading && documents.length === 0 ? (
              [0, 1, 2, 3, 4].map((i) => (
                <tr key={i} className="border-b border-[#E3ECF8] dark:border-[#1E3250]">
                  <td colSpan={8} className="px-4 py-5">
                    <div className="space-y-2" aria-hidden="true">
                      <div className="h-3.5 w-64 max-w-full rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                      <div className="h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                    </div>
                  </td>
                </tr>
              ))
            ) : documents.length > 0 ? (
              documents.map((doc) => (
                <KnowledgeDocumentRow
                  key={doc.id}
                  document={doc}
                  isSelected={selectedIds.includes(doc.id)}
                  onSelectRow={onSelectRow}
                  onPreview={onPreview}
                  onDownload={onDownload}
                  onEdit={onEdit}
                  onChangeCategory={onChangeCategory}
                  onDelete={onDelete}
                  onReprocess={onReprocess}
                  canDelete={canDelete}
                />
              ))
            ) : (
              <tr>
                <td colSpan={8}>
                  <KnowledgeEmptyState
                    isFiltered={isFiltered}
                    onResetFilters={onResetFilters}
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
