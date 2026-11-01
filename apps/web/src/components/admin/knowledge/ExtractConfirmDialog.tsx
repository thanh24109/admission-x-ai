"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FileStack, Loader2, ScanText, X } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { getDocumentTitle } from "@/data/knowledgeDocumentsMock";

interface ExtractConfirmDialogProps {
  document: KnowledgeDocument | null;
  pageCount: number;
  maxPages: number;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Documents longer than the page limit (INGESTION_MAX_PAGES_WITHOUT_CONFIRMATION, 30) need the
 * ADMIN to confirm before extraction: scanned pages are sent to Gemini one by one.
 */
export function ExtractConfirmDialog({
  document,
  pageCount,
  maxPages,
  isSubmitting,
  onClose,
  onConfirm,
}: ExtractConfirmDialogProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!document) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [document, isSubmitting, onClose]);

  if (!document || !mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="extract-confirm-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Đóng"
          className="absolute right-4 top-4 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <FileStack className="w-5 h-5" />
          </div>
          <div className="pr-6">
            <h2 id="extract-confirm-title" className="text-base font-bold text-[#07164F] dark:text-white">
              Tài liệu dài {pageCount} trang
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
              Vượt giới hạn {maxPages} trang cho mỗi lần trích xuất. Cần ADMIN xác nhận trước khi chạy.
            </p>
          </div>
        </div>

        <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-[#071328] border border-slate-200/80 dark:border-slate-800 text-xs">
          <p className="font-semibold text-slate-800 dark:text-slate-200 break-words">{getDocumentTitle(document)}</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            {document.fileType?.toUpperCase()} · {pageCount} trang · {document.categoryName}
          </p>
        </div>

        <ul className="mt-3 space-y-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
          <li>• Worker đọc lần lượt từng trang; tài liệu dài mất nhiều thời gian hơn.</li>
          <li>• Trang scan hoặc ảnh sẽ được gửi cho Gemini đọc, phát sinh chi phí theo số trang.</li>
          <li>• Bản trích xuất mới là một phiên bản mới; phiên bản cũ được giữ lại.</li>
        </ul>

        <div className="flex items-center justify-end gap-2.5 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
            <span>Vẫn trích xuất {pageCount} trang</span>
          </button>
        </div>
      </div>
    </div>,
    window.document.body
  );
}
