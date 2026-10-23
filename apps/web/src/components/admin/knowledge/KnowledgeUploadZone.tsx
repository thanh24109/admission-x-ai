"use client";

import React, { useState, useRef, DragEvent, ChangeEvent } from "react";
import { UploadCloud, FolderOpen, Upload } from "lucide-react";
import {
  UploadQueueItem,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import {
  KNOWLEDGE_CATEGORIES,
  extractFileType,
} from "@/data/knowledgeDocumentsMock";
import { SelectedFilesQueue } from "./SelectedFilesQueue";

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50MB

interface KnowledgeUploadZoneProps {
  onFilesSubmitted: (validFiles: UploadQueueItem[]) => void;
  showToast: (message: string, type?: "success" | "error" | "warning") => void;
}

export function KnowledgeUploadZone({
  onFilesSubmitted,
  showToast,
}: KnowledgeUploadZoneProps) {
  const [queue, setQueue] = useState<UploadQueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Xử lý nạp các tệp vào hàng đợi kèm validation
  const processFiles = (fileList: FileList | File[]) => {
    const newItems: UploadQueueItem[] = [];
    const filesArray = Array.from(fileList);

    if (filesArray.length === 0) return;

    filesArray.forEach((file) => {
      const fileType = extractFileType(file.name);
      const isOversized = file.size > MAX_FILE_SIZE_BYTES;
      const isUnsupported = fileType === "unsupported";
      const isDuplicate = queue.some(
        (item) => item.name === file.name && item.sizeBytes === file.size
      );

      let status: UploadQueueItem["status"] = "valid";
      let errorMessage: string | undefined;

      if (isUnsupported) {
        status = "unsupported";
        errorMessage = "Định dạng không được hỗ trợ. Chỉ nhận PDF, DOCX, DOC, PPTX, XLSX.";
      } else if (isOversized) {
        status = "oversized";
        errorMessage = "Dung lượng vượt quá giới hạn 50MB.";
      } else if (isDuplicate) {
        status = "duplicate";
        errorMessage = "Tệp này đã có sẵn trong danh sách chờ.";
      }

      newItems.push({
        id: `upload-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        file,
        name: file.name,
        sizeBytes: file.size,
        fileType: fileType as KnowledgeDocumentFileType | "unsupported",
        categoryId: KNOWLEDGE_CATEGORIES[0].id,
        status,
        errorMessage,
      });
    });

    setQueue((prev) => [...prev, ...newItems]);
    showToast(`Đã thêm ${newItems.length} tệp vào danh sách chuẩn bị tải lên.`);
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
    fileInputRef.current?.click();
  };

  const handleRemoveQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearQueue = () => {
    setQueue([]);
  };

  const handleChangeQueueCategory = (id: string, categoryId: string) => {
    setQueue((prev) =>
      prev.map((item) => (item.id === id ? { ...item, categoryId } : item))
    );
  };

  const handleUploadClick = () => {
    const validItems = queue.filter((item) => item.status === "valid");
    if (validItems.length === 0) {
      showToast("Không có tệp hợp lệ nào để tải lên. Vui lòng kiểm tra lại hàng đợi.", "warning");
      return;
    }

    setIsUploading(true);
    // Client-side mock upload simulation
    setTimeout(() => {
      onFilesSubmitted(validItems);
      setQueue([]);
      setIsUploading(false);
    }, 600);
  };

  const validCount = queue.filter((item) => item.status === "valid").length;

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs transition-colors">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.doc,.pptx,.xlsx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Upload Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#07164F] dark:text-white tracking-tight">
            Thêm tài liệu mới
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Hỗ trợ các định dạng: PDF, DOCX, DOC, PPTX, XLSX (tối đa 50MB/tệp)
          </p>
        </div>

        {/* Right Top Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={triggerFileInput}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-[#0866F5]" />
            <span>Chọn tệp</span>
          </button>

          <button
            type="button"
            onClick={handleUploadClick}
            disabled={validCount === 0 || isUploading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Tải lên {validCount > 0 ? `(${validCount})` : ""}</span>
          </button>
        </div>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={triggerFileInput}
        className={`relative rounded-2xl border-2 border-dashed p-8 sm:p-10 text-center transition-all cursor-pointer select-none flex flex-col items-center justify-center ${
          isDragging
            ? "border-[#0866F5] bg-[#0866F5]/10 scale-[0.99]"
            : "border-[#0866F5]/40 dark:border-[#0866F5]/30 hover:border-[#0866F5] bg-blue-50/20 dark:bg-blue-950/10 hover:bg-blue-50/40 dark:hover:bg-blue-950/20"
        }`}
      >
        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#0866F5] dark:text-blue-400 mb-3 group-hover:scale-105 transition-transform">
          <UploadCloud className="w-7 h-7" />
        </div>

        <p className="text-sm font-semibold text-[#07164F] dark:text-white">
          Kéo thả tệp vào đây hoặc{" "}
          <span className="text-[#0866F5] dark:text-blue-400 underline underline-offset-2">
            chọn tệp
          </span>
        </p>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
          Có thể chọn nhiều tệp cùng lúc
        </p>
      </div>

      {/* Upload Queue Display */}
      <SelectedFilesQueue
        queue={queue}
        onRemoveItem={handleRemoveQueueItem}
        onClearQueue={handleClearQueue}
        onChangeCategory={handleChangeQueueCategory}
        onUpload={handleUploadClick}
        isUploading={isUploading}
      />
    </div>
  );
}
