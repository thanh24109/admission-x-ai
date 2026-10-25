"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  FileText,
  FileCode,
  FileSpreadsheet,
  Presentation,
  ImageIcon,
  Download,
  X,
  Calendar,
  Layers,
  HardDrive,
  Info,
  AlertCircle,
  Tag,
} from "lucide-react";
import {
  KnowledgeDocument,
  KnowledgeDocumentFileType,
} from "@/types/knowledgeDocument";
import { formatFileSize, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { KnowledgeStatusBadge } from "./KnowledgeStatusBadge";

interface PreviewDocumentDialogProps {
  isOpen: boolean;
  document: KnowledgeDocument | null;
  onClose: () => void;
  onDownload: (doc: KnowledgeDocument) => void;
}

export function PreviewDocumentDialog({
  isOpen,
  document,
  onClose,
  onDownload,
}: PreviewDocumentDialogProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !document || !mounted) return null;

  const getFileIcon = (type: KnowledgeDocumentFileType | null) => {
    switch (type) {
      case "pdf":
        return <FileText className="w-6 h-6 text-rose-500" />;
      case "doc":
      case "docx":
        return <FileCode className="w-6 h-6 text-blue-500" />;
      case "xlsx":
        return <FileSpreadsheet className="w-6 h-6 text-emerald-500" />;
      case "pptx":
        return <Presentation className="w-6 h-6 text-orange-500" />;
      case "jpg":
      case "png":
        return <ImageIcon className="w-6 h-6 text-violet-500" />;
      default:
        return <FileText className="w-6 h-6 text-slate-400" />;
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header with Icon & Filename */}
        <div className="flex items-start gap-3.5 pr-8">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#071328] border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0">
            {getFileIcon(document.fileType)}
          </div>
          <div>
            <h2 className="text-base font-bold text-[#07164F] dark:text-white break-all">
              {getDocumentTitle(document)}
            </h2>
            {document.title && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 break-all">
                {document.filename}
              </p>
            )}
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <KnowledgeStatusBadge status={document.status} />
              <span className="font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                {document.fileType}
              </span>
            </div>
          </div>
        </div>

        {/* Metadata Details */}
        <div className="mt-5 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#071328] border border-slate-200/80 dark:border-slate-800">
            <div className="space-y-1">
              <span className="text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 text-[11px]">
                <Layers className="w-3.5 h-3.5 text-[#0866F5]" />
                Danh mục:
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {document.categoryName}
              </p>
            </div>

            <div className="space-y-1">
              <span className="text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 text-[11px]">
                <HardDrive className="w-3.5 h-3.5 text-[#0866F5]" />
                Dung lượng:
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {formatFileSize(document.fileSizeBytes)}
              </p>
            </div>

            <div className="space-y-1 col-span-2">
              <span className="text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1.5 text-[11px]">
                <Calendar className="w-3.5 h-3.5 text-[#0866F5]" />
                Ngày tải lên hệ thống:
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {document.uploadedAt}
              </p>
            </div>
          </div>

          {/* Description */}
          {document.description && (
            <div className="space-y-1">
              <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#0866F5]" />
                Mô tả nội dung:
              </span>
              <p className="p-3 rounded-xl bg-white dark:bg-[#071328] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 leading-relaxed">
                {document.description}
              </p>
            </div>
          )}

          {/* Error notice if failed */}
          {document.status === "failed" && document.errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Lỗi xử lý tài liệu:</p>
                <p className="mt-0.5">{document.errorMessage}</p>
              </div>
            </div>
          )}

          {/* Keywords */}
          {document.keywords && document.keywords.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-semibold flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#0866F5]" />
                Từ khóa tìm kiếm:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {document.keywords.map((kw, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/40 text-[11px]"
                  >
                    #{kw}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions Footer */}
        <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-[#E3ECF8] dark:border-[#1E3250]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => onDownload(document)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải về tệp</span>
          </button>
        </div>
      </div>
    </div>,
    window.document.body
  );
}
