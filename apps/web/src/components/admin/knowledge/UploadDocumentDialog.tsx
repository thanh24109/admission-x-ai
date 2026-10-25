"use client";

import React, { useState, useRef, useEffect, DragEvent, ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { UploadCloud, Upload, X, Loader2 } from "lucide-react";
import {
  CategoryOption,
  UploadQueueItem,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import { extractFileType } from "@/data/knowledgeDocumentsMock";
import { SelectedFilesQueue } from "./SelectedFilesQueue";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

interface UploadDocumentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  categories: CategoryOption[];
  /**
   * Uploads the files; resolves with the error message of each file the server refused
   * (keyed by queue item id). Files without an entry were uploaded.
   */
  onFilesSubmitted: (validFiles: UploadQueueItem[]) => Promise<Record<string, string>>;
  showToast: (message: string, type?: "success" | "error" | "warning") => void;
}

export function UploadDocumentDialog({
  isOpen,
  onClose,
  categories,
  onFilesSubmitted,
  showToast,
}: UploadDocumentDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [missingTitleIds, setMissingTitleIds] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Each opening starts with an empty form.
  useEffect(() => {
    if (!isOpen) return;
    setQueue([]);
    setMissingTitleIds([]);
    setIsDragging(false);
    setIsUploading(false);
  }, [isOpen]);

  const handleClose = () => {
    if (!isUploading) onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isUploading) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isUploading, onClose]);

  if (!isOpen || !mounted) return null;

  // Xử lý nạp các tệp vào danh sách kèm validation
  const processFiles = (fileList: FileList | File[]) => {
    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    const newItems: UploadQueueItem[] = filesArray.map((file) => {
      const fileType = extractFileType(file.name);
      const isDuplicate = queue.some(
        (item) => item.name === file.name && item.sizeBytes === file.size
      );

      let status: UploadQueueItem["status"] = "valid";
      let errorMessage: string | undefined;

      if (fileType === "unsupported") {
        status = "unsupported";
        errorMessage = "Chỉ nhận PDF, DOCX, DOC, PPTX, XLSX, JPG, PNG.";
      } else if (file.size > MAX_FILE_SIZE_BYTES) {
        status = "oversized";
        errorMessage = "Dung lượng vượt quá giới hạn 50MB.";
      } else if (isDuplicate) {
        status = "duplicate";
        errorMessage = "Tệp này đã có trong danh sách.";
      }

      return {
        id: `upload-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        file,
        name: file.name,
        sizeBytes: file.size,
        fileType: fileType as KnowledgeDocumentFileType | "unsupported",
        title: "",
        categoryId: categories[0]?.id ?? "",
        status,
        errorMessage,
      };
    });

    setQueue((prev) => [...prev, ...newItems]);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isUploading) return;
    if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      // Reset input value to allow selecting same file again if removed
      e.target.value = "";
    }
  };

  const triggerFileInput = () => {
    if (!isUploading) fileInputRef.current?.click();
  };

  const handleRemoveQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
    setMissingTitleIds((prev) => prev.filter((item) => item !== id));
  };

  const handleClearQueue = () => {
    setQueue([]);
    setMissingTitleIds([]);
  };

  const handleChangeTitle = (id: string, title: string) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, title, uploadError: undefined } : item))
    );
    if (title.trim()) {
      setMissingTitleIds((prev) => prev.filter((item) => item !== id));
    }
  };

  const handleChangeCategory = (id: string, categoryId: string) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, categoryId, uploadError: undefined } : item))
    );
  };

  const validItems = queue.filter((item) => item.status === "valid");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validItems.length === 0) {
      showToast("Chưa có tệp hợp lệ nào để tải lên.", "warning");
      return;
    }
    if (validItems.some((item) => !item.categoryId)) {
      showToast("Vui lòng chọn danh mục cho từng tệp.", "warning");
      return;
    }

    const missing = validItems.filter((item) => !item.title.trim()).map((item) => item.id);
    setMissingTitleIds(missing);
    if (missing.length > 0) {
      window.document.getElementById(`upload-title-${missing[0]}`)?.focus();
      return;
    }

    setIsUploading(true);
    let failures: Record<string, string>;
    try {
      failures = await onFilesSubmitted(
        validItems.map((item) => ({ ...item, title: item.title.trim() }))
      );
    } finally {
      setIsUploading(false);
    }
    if (Object.keys(failures).length === 0) {
      onClose();
      return;
    }
    // Keep only the refused files, each with the server's reason; the rest were uploaded.
    setQueue((prev) =>
      prev
        .filter((item) => item.status !== "valid" || item.id in failures)
        .map((item) =>
          item.id in failures ? { ...item, uploadError: failures[item.id] } : item
        )
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl text-left"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 p-5 sm:px-6 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#0866F5] dark:text-blue-400 shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="upload-dialog-title"
                className="text-base font-bold text-[#07164F] dark:text-white"
              >
                Tải tài liệu lên
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                PDF, DOCX, DOC, PPTX, XLSX hoặc ảnh JPG, PNG, tối đa 50MB mỗi tệp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:px-6 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.pptx,.xlsx,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Drag & Drop Zone */}
          <div
            role="button"
            tabIndex={0}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={triggerFileInput}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerFileInput();
              }
            }}
            className={`rounded-xl border-2 border-dashed text-center transition-all cursor-pointer select-none flex flex-col items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]/40 ${
              queue.length > 0 ? "p-4" : "p-8"
            } ${
              isDragging
                ? "border-[#0866F5] bg-[#0866F5]/10"
                : "border-[#0866F5]/40 dark:border-[#0866F5]/30 hover:border-[#0866F5] bg-blue-50/20 dark:bg-blue-950/10 hover:bg-blue-50/40 dark:hover:bg-blue-950/20"
            }`}
          >
            {queue.length === 0 && (
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#0866F5] dark:text-blue-400 mb-3">
                <UploadCloud className="w-6 h-6" />
              </div>
            )}
            <p className="text-sm font-semibold text-[#07164F] dark:text-white">
              {queue.length > 0 ? "Thêm tệp khác: kéo thả hoặc " : "Kéo thả tệp vào đây hoặc "}
              <span className="text-[#0866F5] dark:text-blue-400 underline underline-offset-2">
                chọn tệp
              </span>
            </p>
            {queue.length === 0 && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                Có thể chọn nhiều tệp, mỗi tệp cần một tiêu đề và danh mục
              </p>
            )}
          </div>

          {categories.length === 0 && (
            <p
              role="alert"
              className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-amber-700 dark:text-amber-300 text-xs font-medium"
            >
              Chưa có danh mục tài liệu nào. Hãy tạo danh mục trước khi tải tài liệu lên.
            </p>
          )}

          <SelectedFilesQueue
            queue={queue}
            categories={categories}
            missingTitleIds={missingTitleIds}
            onRemoveItem={handleRemoveQueueItem}
            onClearQueue={handleClearQueue}
            onChangeTitle={handleChangeTitle}
            onChangeCategory={handleChangeCategory}
            disabled={isUploading}
          />
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 p-4 sm:px-6 border-t border-[#E3ECF8] dark:border-[#1E3250]">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={validItems.length === 0 || categories.length === 0 || isUploading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>
              {isUploading
                ? "Đang tải lên..."
                : `Tải lên${validItems.length > 0 ? ` (${validItems.length})` : ""}`}
            </span>
          </button>
        </div>
      </form>
    </div>,
    window.document.body
  );
}
