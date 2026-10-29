"use client";

import React, { useState, useRef, useEffect, DragEvent, ChangeEvent } from "react";
import { createPortal } from "react-dom";
import { Check, UploadCloud, Upload, X, Loader2 } from "lucide-react";
import {
  CategoryOption,
  UploadDetails,
  UploadQueueItem,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import { extractFileType } from "@/data/knowledgeDocumentsMock";
import { suggestCategoryId, suggestTitle, suggestUploadDetails } from "@/data/uploadSuggestionsMock";
import { cn } from "@/lib/utils";
import { UploadFileList } from "./UploadFileList";
import { UploadMetadataForm } from "./UploadMetadataForm";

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
  /** Demo mode: the extra metadata of the design, pre-filled from the file name ("Tự điền"). */
  withSampleFields?: boolean;
  /** Titles offered in "Thay thế cho văn bản". */
  replaceOptions?: string[];
}

const STEPS = ["Chọn tệp", "Metadata", "Xử lý"];

/** "Chọn tệp → Metadata → Xử lý"; processing starts on the server after the upload. */
function UploadSteps({ current }: { current: number }) {
  return (
    <ol aria-label="Các bước" className="hidden md:flex items-center gap-2.5 text-xs">
      {STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <React.Fragment key={label}>
            {index > 0 && <li aria-hidden="true" className="w-6 h-px bg-slate-300 dark:bg-slate-700" />}
            <li
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 font-semibold",
                done && "text-emerald-600 dark:text-emerald-400",
                active && "text-[#0866F5] dark:text-blue-400",
                !done && !active && "text-[#64748B] dark:text-[#94A3B8] font-medium"
              )}
            >
              <span
                className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold",
                  done && "bg-emerald-50 dark:bg-emerald-950/50",
                  active && "bg-[#0866F5] text-white",
                  !done && !active && "border border-slate-300 dark:border-slate-700"
                )}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : index + 1}
              </span>
              {label}
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}

export function UploadDocumentDialog({
  isOpen,
  onClose,
  categories,
  onFilesSubmitted,
  showToast,
  withSampleFields = false,
  replaceOptions,
}: UploadDocumentDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
    setSelectedId(null);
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

  const selectedItem = queue.find((item) => item.id === selectedId && item.status === "valid");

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

      const details =
        withSampleFields && status === "valid" ? suggestUploadDetails(file.name, fileType, new Date()) : undefined;
      return {
        id: `upload-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        file,
        name: file.name,
        sizeBytes: file.size,
        fileType: fileType as KnowledgeDocumentFileType | "unsupported",
        title: details?.autoFilled.includes("title") ? suggestTitle(file.name) : "",
        details,
        categoryId:
          (details && categories.find((category) => category.id === suggestCategoryId(file.name))?.id) ??
          categories[0]?.id ??
          "",
        description: "",
        keywordsText: "",
        status,
        errorMessage,
      };
    });

    setQueue((prev) => [...prev, ...newItems]);
    // Open the first new valid file in the form when nothing is being edited.
    const firstValid = newItems.find((item) => item.status === "valid");
    if (firstValid && !selectedItem) setSelectedId(firstValid.id);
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
    const remaining = queue.filter((item) => item.id !== id);
    setQueue(remaining);
    setMissingTitleIds((prev) => prev.filter((item) => item !== id));
    if (id === selectedId) {
      setSelectedId(remaining.find((item) => item.status === "valid")?.id ?? null);
    }
  };

  const handleChangeField = (
    id: string,
    field: "title" | "categoryId" | "description" | "keywordsText",
    value: string
  ) => {
    setQueue((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const details =
          field === "title" && item.details
            ? { ...item.details, autoFilled: item.details.autoFilled.filter((name) => name !== "title") }
            : item.details;
        return { ...item, [field]: value, details, uploadError: undefined };
      })
    );
    if (field === "title" && value.trim()) {
      setMissingTitleIds((prev) => prev.filter((item) => item !== id));
    }
  };

  // Demo mode: a field typed by the user is no longer marked "Tự điền".
  const handleChangeDetails = (id: string, patch: Partial<UploadDetails>) => {
    setQueue((prev) =>
      prev.map((item) =>
        item.id === id && item.details
          ? {
              ...item,
              details: {
                ...item.details,
                ...patch,
                autoFilled: item.details.autoFilled.filter((field) => !(field in patch)),
              },
            }
          : item
      )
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
      setSelectedId(missing[0]);
      // The form re-renders for that file first, then its title gets the focus.
      requestAnimationFrame(() =>
        window.document.getElementById(`upload-title-${missing[0]}`)?.focus()
      );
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
    setSelectedId(Object.keys(failures)[0]);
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
        className="relative w-full max-w-5xl max-h-[90vh] flex flex-col bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl text-left overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center gap-4 px-5 sm:px-6 py-4 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#0866F5] dark:text-blue-400 shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 id="upload-dialog-title" className="text-base font-bold text-[#07164F] dark:text-white">
                Tải tài liệu lên
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {withSampleFields
                  ? "Metadata đi kèm từng chunk, dùng để lọc theo hiệu lực, đối tượng và trích dẫn đúng văn bản."
                  : "Mỗi tệp cần tiêu đề và danh mục; mô tả, từ khóa giúp tìm lại tài liệu."}
              </p>
            </div>
          </div>
          <UploadSteps current={queue.length === 0 ? 0 : 1} />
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

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.doc,.pptx,.xlsx,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          <div
            className={cn(
              "p-5 space-y-4",
              queue.length > 0
                ? "md:w-[340px] md:shrink-0 md:overflow-y-auto bg-slate-50/70 dark:bg-[#071328]/60 border-b md:border-b-0 md:border-r border-[#E3ECF8] dark:border-[#1E3250]"
                : "flex-1"
            )}
          >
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
              className={cn(
                "rounded-xl border-2 border-dashed text-center transition-all cursor-pointer select-none flex flex-col items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]/40",
                queue.length > 0 ? "p-4" : "p-12",
                isDragging
                  ? "border-[#0866F5] bg-[#0866F5]/10"
                  : "border-blue-200 dark:border-blue-900/60 hover:border-[#0866F5] bg-[#F8FBFF] dark:bg-blue-950/10 hover:bg-blue-50/60 dark:hover:bg-blue-950/20"
              )}
            >
              {queue.length === 0 && (
                <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#0866F5] dark:text-blue-400 mb-3">
                  <UploadCloud className="w-6 h-6" />
                </div>
              )}
              <p className="text-sm font-semibold text-[#07164F] dark:text-white">
                {queue.length > 0 ? "Kéo thả thêm tệp hoặc " : "Kéo thả tệp vào đây hoặc "}
                <span className="text-[#0866F5] dark:text-blue-400 underline underline-offset-2">chọn từ máy</span>
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                PDF, DOCX, DOC, PPTX, XLSX, JPG, PNG · tối đa 50 MB/tệp
              </p>
            </div>

            {categories.length === 0 && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-amber-700 dark:text-amber-300 text-xs font-medium"
              >
                Chưa có danh mục tài liệu nào. Hãy tạo danh mục trước khi tải tài liệu lên.
              </p>
            )}

            {queue.length > 0 && (
              <UploadFileList
                queue={queue}
                selectedId={selectedItem?.id ?? null}
                missingTitleIds={missingTitleIds}
                onSelect={setSelectedId}
                onRemove={handleRemoveQueueItem}
                disabled={isUploading}
              />
            )}
          </div>

          {queue.length > 0 && (
            <div className="flex-1 min-w-0 p-5 sm:px-7 md:overflow-y-auto">
              {selectedItem ? (
                <UploadMetadataForm
                  item={selectedItem}
                  categories={categories}
                  titleMissing={missingTitleIds.includes(selectedItem.id)}
                  onChange={handleChangeField}
                  onChangeDetails={handleChangeDetails}
                  replaceOptions={replaceOptions}
                  disabled={isUploading}
                />
              ) : (
                <p className="h-full min-h-[200px] flex items-center justify-center text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Chọn một tệp hợp lệ bên trái để nhập metadata.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center gap-2.5 px-5 sm:px-6 py-3.5 border-t border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50/70 dark:bg-[#071328]/60">
          {queue.length > validItems.length && (
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {queue.length - validItems.length} tệp không hợp lệ sẽ bị bỏ qua.
            </span>
          )}
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="ml-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={validItems.length === 0 || categories.length === 0 || isUploading}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>
              {isUploading
                ? "Đang tải lên..."
                : validItems.length > 0
                ? `Tải lên ${validItems.length} tệp`
                : "Tải lên"}
            </span>
          </button>
        </div>
      </form>
    </div>,
    window.document.body
  );
}
