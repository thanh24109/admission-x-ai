"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { getDocumentTitle } from "@/data/knowledgeDocumentsMock";

interface DeleteDocumentDialogProps {
  isOpen: boolean;
  document: KnowledgeDocument | null;
  onClose: () => void;
  onConfirm: (id: string) => void;
}

export function DeleteDocumentDialog({
  isOpen,
  document,
  onClose,
  onConfirm,
}: DeleteDocumentDialogProps) {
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

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Warning Icon & Heading */}
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-100 dark:border-rose-900/40 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h2
              id="delete-dialog-title"
              className="text-base font-bold text-[#07164F] dark:text-white"
            >
              Xóa tài liệu?
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
              Bạn có chắc chắn muốn xóa tài liệu này khỏi danh sách?
            </p>
          </div>
        </div>

        {/* Selected Document Info */}
        <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-[#071328] border border-slate-200/80 dark:border-slate-800 text-xs">
          <p className="font-semibold text-slate-800 dark:text-slate-200 break-all">
            {getDocumentTitle(document)}
          </p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Danh mục: {document.categoryName}
          </p>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5">
          Lưu ý: Thao tác này sẽ gỡ bỏ tài liệu khỏi danh sách tri thức của hệ thống RAG trên giao diện hiện tại.
        </p>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(document.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa tài liệu</span>
          </button>
        </div>
      </div>
    </div>,
    window.document.body
  );
}
