"use client";

import React from "react";
import {
  FileText,
  FileCode,
  FileSpreadsheet,
  Presentation,
  ImageIcon,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  CategoryOption,
  UploadQueueItem,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import { formatFileSize } from "@/data/knowledgeDocumentsMock";

export const TITLE_MAX_LENGTH = 255;

interface SelectedFilesQueueProps {
  queue: UploadQueueItem[];
  categories: CategoryOption[];
  /** Ids of valid items whose title is missing after a submit attempt. */
  missingTitleIds: string[];
  onRemoveItem: (id: string) => void;
  onClearQueue: () => void;
  onChangeTitle: (id: string, title: string) => void;
  onChangeCategory: (id: string, categoryId: string) => void;
  disabled?: boolean;
}

export function SelectedFilesQueue({
  queue,
  categories,
  missingTitleIds,
  onRemoveItem,
  onClearQueue,
  onChangeTitle,
  onChangeCategory,
  disabled = false,
}: SelectedFilesQueueProps) {
  if (queue.length === 0) return null;

  const validCount = queue.filter((item) => item.status === "valid").length;
  const hasInvalid = queue.some((item) => item.status !== "valid");

  const getFileIcon = (type: KnowledgeDocumentFileType | "unsupported") => {
    switch (type) {
      case "pdf":
        return <FileText className="w-5 h-5 text-red-500" />;
      case "doc":
      case "docx":
        return <FileCode className="w-5 h-5 text-blue-500" />;
      case "xlsx":
        return <FileSpreadsheet className="w-5 h-5 text-emerald-500" />;
      case "pptx":
        return <Presentation className="w-5 h-5 text-orange-500" />;
      case "jpg":
      case "png":
        return <ImageIcon className="w-5 h-5 text-violet-500" />;
      default:
        return <FileText className="w-5 h-5 text-slate-400" />;
    }
  };

  const getStatusBadge = (item: UploadQueueItem) => {
    switch (item.status) {
      case "valid":
        if (item.uploadError) {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40">
              <AlertCircle className="w-3 h-3" />
              <span>Bị từ chối</span>
            </span>
          );
        }
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
            <CheckCircle2 className="w-3 h-3" />
            <span>Hợp lệ</span>
          </span>
        );
      case "oversized":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40">
            <AlertCircle className="w-3 h-3" />
            <span>Vượt quá 50MB</span>
          </span>
        );
      case "unsupported":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40">
            <AlertCircle className="w-3 h-3" />
            <span>Định dạng không hỗ trợ</span>
          </span>
        );
      case "duplicate":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40">
            <AlertTriangle className="w-3 h-3" />
            <span>Đã có trong hàng đợi</span>
          </span>
        );
    }
  };

  const inputClass =
    "w-full h-9 px-3 text-xs sm:text-sm rounded-lg border bg-white dark:bg-[#0A1730] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all disabled:opacity-60";

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#07164F] dark:text-white">
            Tệp đã chọn ({queue.length})
          </span>
          {hasInvalid && (
            <span className="text-amber-600 dark:text-amber-400 text-[11px] flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              {queue.length - validCount} tệp không hợp lệ sẽ bị bỏ qua
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClearQueue}
          disabled={disabled}
          className="text-xs text-[#64748B] hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 transition-colors inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa tất cả</span>
        </button>
      </div>

      <ul className="space-y-2.5">
        {queue.map((item) => {
          const titleMissing = missingTitleIds.includes(item.id);
          const titleId = `upload-title-${item.id}`;
          const categoryId = `upload-category-${item.id}`;
          return (
            <li
              key={item.id}
              className={`p-3 rounded-xl border text-xs transition-colors ${
                item.status === "valid" && !item.uploadError
                  ? "bg-slate-50/70 dark:bg-[#071328] border-slate-200/80 dark:border-slate-800"
                  : "bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40"
              }`}
            >
              {/* File info, status and remove */}
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#0A1730] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                  {getFileIcon(item.fileType)}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="font-semibold text-slate-800 dark:text-slate-100 truncate"
                    title={item.name}
                  >
                    {item.name}
                  </p>
                  <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    <span>{formatFileSize(item.sizeBytes)}</span>
                    <span>•</span>
                    <span>{item.fileType.toUpperCase()}</span>
                  </div>
                </div>
                {/* Invalid files show their badge next to the reason, below. */}
                {item.status === "valid" && (
                  <div className="hidden sm:block shrink-0">{getStatusBadge(item)}</div>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  disabled={disabled}
                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  aria-label={`Bỏ tệp ${item.name}`}
                  title="Bỏ tệp khỏi danh sách"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {item.uploadError && (
                <p
                  role="alert"
                  className="mt-2 flex items-start gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                  <span>{item.uploadError}</span>
                </p>
              )}

              {item.status === "valid" ? (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_200px] gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor={titleId}
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Tiêu đề <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id={titleId}
                      type="text"
                      value={item.title}
                      maxLength={TITLE_MAX_LENGTH}
                      disabled={disabled}
                      onChange={(e) => onChangeTitle(item.id, e.target.value)}
                      aria-invalid={titleMissing}
                      aria-describedby={titleMissing ? `${titleId}-error` : undefined}
                      placeholder="Ví dụ: Quy chế đào tạo đại học chính quy 2026"
                      className={`${inputClass} ${
                        titleMissing
                          ? "border-rose-400 dark:border-rose-700"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    />
                    {titleMissing && (
                      <p
                        id={`${titleId}-error`}
                        className="text-[11px] text-rose-600 dark:text-rose-400"
                      >
                        Vui lòng nhập tiêu đề cho tài liệu.
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={categoryId}
                      className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Danh mục <span className="text-rose-500">*</span>
                    </label>
                    <select
                      id={categoryId}
                      value={item.categoryId}
                      disabled={disabled}
                      onChange={(e) => onChangeCategory(item.id, e.target.value)}
                      className={`${inputClass} border-slate-200 dark:border-slate-700 cursor-pointer`}
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {getStatusBadge(item)}
                  {item.errorMessage && (
                    <span className="text-[11px] text-rose-600 dark:text-rose-400">
                      {item.errorMessage}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
