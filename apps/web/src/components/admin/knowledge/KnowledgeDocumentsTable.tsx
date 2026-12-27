"use client";

import React, { useRef, useEffect } from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { KnowledgeDocumentRow } from "./KnowledgeDocumentRow";
import { KnowledgeEmptyState } from "./KnowledgeEmptyState";


interface KnowledgeDocumentsTableProps {
  documents: KnowledgeDocument[];
  selectedIds: string[];
  onSelectAllPage: (selected: boolean) => void;
  onSelectRow: (id: string, selected: boolean) => void;
  onPreview: (doc: KnowledgeDocument) => void;
  onDownload: (doc: KnowledgeDocument) => void;
  onEdit: (doc: KnowledgeDocument) => void;
  onChangeCategory: (doc: KnowledgeDocument) => void;
  onDelete: (doc: KnowledgeDocument) => void;
  onReprocess: (doc: KnowledgeDocument) => void;
  onResetFilters: () => void;
  isFiltered: boolean;
  /** Deleting is shown only to administrators. */
  canDelete?: boolean;
  /** Starting an extraction is shown only to administrators. */
  canExtract?: boolean;
  onExtract?: (doc: KnowledgeDocument) => void;
  /** Row whose extraction request is being sent. */
  extractingId?: string | null;
  isLoading?: boolean;
  /** Message of the last failed load; shown instead of the rows. */
  error?: string | null;
  onRetry?: () => void;
}

/** Rows of the documents card; the card itself, tabs and filters live in KnowledgeSourcesContent. */
export function KnowledgeDocumentsTable({
  documents,
  selectedIds,
  onSelectAllPage,
  onSelectRow,
  onPreview,
  onDownload,
  onEdit,
  onChangeCategory,
  onDelete,
  onReprocess,
  onResetFilters,
  isFiltered,
  canDelete = true,
  canExtract = false,
  onExtract,
  extractingId = null,
  isLoading = false,
  error = null,
  onRetry,
}: KnowledgeDocumentsTableProps) {
  const headerCheckboxRef = useRef<HTMLInputElement>(null);
  // Sample documents carry the extra columns of the design (type, validity, chunks).
  // Type, validity and chunk columns: sample documents, or API documents with their metadata.
  const withSample = documents.some((doc) => doc.sample || doc.meta);
  const columnCount = withSample ? 8 : 6;

  const allPageSelected =
    documents.length > 0 && documents.every((doc) => selectedIds.includes(doc.id));
  const somePageSelected =
    documents.some((doc) => selectedIds.includes(doc.id)) && !allPageSelected;

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = somePageSelected;
    }
  }, [somePageSelected]);

  return (
    <div
      className={`overflow-x-auto transition-opacity ${isLoading && documents.length > 0 ? "opacity-60" : ""}`}
      aria-busy={isLoading}
    >
      <table className={`w-full ${withSample ? "min-w-[1120px]" : "min-w-[880px]"} text-left border-collapse`}>
        <thead>
          <tr className="border-y border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50/70 dark:bg-[#071328]/60 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider select-none">
            <th className="p-4 w-10 text-center">
              <input
                ref={headerCheckboxRef}
                type="checkbox"
                checked={allPageSelected}
                onChange={(e) => onSelectAllPage(e.target.checked)}
                aria-label="Chọn tất cả tài liệu trên trang này"
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 cursor-pointer accent-[#0866F5]"
              />
            </th>
            <th className="py-3 px-3">Tài liệu</th>
            <th className="py-3 px-3">{withSample ? "Loại · Danh mục" : "Danh mục"}</th>
            {withSample && <th className="py-3 px-3">Hiệu lực</th>}
            <th className="py-3 px-3">Trạng thái pipeline</th>
            {withSample && <th className="py-3 px-3 text-right">Chunk</th>}
            <th className="py-3 px-3">{withSample ? "Cập nhật" : "Ngày tải lên"}</th>
            <th className="py-3 px-4 text-right">Thao tác</th>
          </tr>
        </thead>
        <tbody>
          {error ? (
            <tr>
              <td colSpan={columnCount} className="px-6 py-12 text-center">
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
                <td colSpan={columnCount} className="px-4 py-5">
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
                canExtract={canExtract}
                onExtract={onExtract}
                isExtracting={extractingId === doc.id}
                withSample={withSample}
              />
            ))
          ) : (
            <tr>
              <td colSpan={columnCount}>
                <KnowledgeEmptyState isFiltered={isFiltered} onResetFilters={onResetFilters} />
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
