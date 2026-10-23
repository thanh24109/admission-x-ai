"use client";

import React from "react";
import {
  FileText,
  FileCode,
  FileSpreadsheet,
  Presentation,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import {
  UploadQueueItem,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import {
  KNOWLEDGE_CATEGORIES,
  formatFileSize,
} from "@/data/knowledgeDocumentsMock";

interface SelectedFilesQueueProps {
  queue: UploadQueueItem[];
  onRemoveItem: (id: string) => void;
  onClearQueue: () => void;
  onChangeCategory: (id: string, categoryId: string) => void;
  onUpload: () => void;
  isUploading?: boolean;
}

export function SelectedFilesQueue({
  queue,
  onRemoveItem,
  onClearQueue,
  onChangeCategory,
  onUpload,
  isUploading = false,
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
      default:
        return <FileText className="w-5 h-5 text-slate-400" />;
    }
  };

  const getStatusBadge = (item: UploadQueueItem) => {
    switch (item.status) {
      case "valid":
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

  return (
    <div className="mt-4 pt-4 border-t border-[#E3ECF8] dark:border-[#1E3250] space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#07164F] dark:text-white">
            Danh sách tệp chờ tải lên ({queue.length} tệp)
          </span>
          {hasInvalid && (
            <span className="text-amber-600 dark:text-amber-400 text-[11px] flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Có {queue.length - validCount} tệp không hợp lệ sẽ bị bỏ qua
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onClearQueue}
          className="text-xs text-[#64748B] hover:text-rose-600 dark:text-[#94A3B8] dark:hover:text-rose-400 transition-colors inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa tất cả</span>
        </button>
      </div>

      {/* File list container */}
      <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
        {queue.map((item) => (
          <div
            key={item.id}
            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border text-xs transition-colors ${
              item.status === "valid"
                ? "bg-slate-50/70 dark:bg-[#071328] border-slate-200/80 dark:border-slate-800"
                : "bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40"
            }`}
          >
            {/* Left: Icon & Info */}
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#0A1730] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
                {getFileIcon(item.fileType)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {item.name}
                </p>
                <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  <span>{formatFileSize(item.sizeBytes)}</span>
                  <span>•</span>
                  <span>{item.fileType.toUpperCase()}</span>
                </div>
              </div>
            </div>

            {/* Right: Category selector, Status badge, Remove */}
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              {item.status === "valid" && (
                <select
                  value={item.categoryId}
                  onChange={(e) => onChangeCategory(item.id, e.target.value)}
                  className="h-8 px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0A1730] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
                  title="Chọn danh mục cho tệp này"
                >
                  {KNOWLEDGE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              )}

              {getStatusBadge(item)}

              <button
                type="button"
                onClick={() => onRemoveItem(item.id)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                title="Xóa tệp khỏi hàng đợi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Upload button action row */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onUpload}
          disabled={validCount === 0 || isUploading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <span>Tải lên {validCount > 0 ? `(${validCount} tệp hợp lệ)` : ""}</span>
        </button>
      </div>
    </div>
  );
}
