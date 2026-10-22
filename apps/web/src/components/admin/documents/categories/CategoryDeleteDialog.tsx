"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, AlertTriangle, ShieldAlert } from "lucide-react";
import { DocumentCategory } from "@/types/documentCategory";

interface CategoryDeleteDialogProps {
  isOpen: boolean;
  category: DocumentCategory | null;
  onClose: () => void;
  onConfirmDelete: (categoryId: string) => void;
}

export function CategoryDeleteDialog({
  isOpen,
  category,
  onClose,
  onConfirmDelete,
}: CategoryDeleteDialogProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !category || !mounted) return null;

  const hasDocuments = category.documentCount > 0;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0 }}
      className="fixed inset-0 z-50 m-0 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-lg text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {hasDocuments ? (
          // ==========================================
          // CASE 1: documentCount > 0 -> PREVENT DELETION
          // ==========================================
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="delete-dialog-title"
                  className="text-base font-bold text-[#07164F] dark:text-white"
                >
                  Không thể xóa danh mục này
                </h3>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Danh mục đang liên kết với văn bản học vụ
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/30 text-xs text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
              <p>
                Danh mục <span className="font-bold">&ldquo;{category.name}&rdquo;</span> hiện đang chứa{" "}
                <span className="font-bold underline">{category.documentCount} tài liệu</span> trong Kho tri thức RAG.
              </p>
              <p>
                Để đảm bảo tính toàn vẹn dữ liệu và tránh gián đoạn câu trả lời AI cho sinh viên, bạn không thể xóa danh mục đang có tài liệu. Vui lòng di chuyển hoặc phân loại lại các tài liệu này sang danh mục khác trước.
              </p>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#F1F5F9] dark:bg-[#1E293B] text-[#07164F] dark:text-white hover:bg-[#E2E8F0] dark:hover:bg-[#334155] transition-colors cursor-pointer"
              >
                Đã hiểu & Đóng
              </button>
            </div>
          </div>
        ) : (
          // ==========================================
          // CASE 2: documentCount === 0 -> ALLOW DELETION
          // ==========================================
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="delete-dialog-title"
                  className="text-base font-bold text-[#07164F] dark:text-white"
                >
                  Xóa danh mục tài liệu?
                </h3>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Mã slug: <code className="font-mono">{category.slug}</code>
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Bạn có chắc chắn muốn xóa danh mục{" "}
              <span className="font-bold text-[#07164F] dark:text-white">
                &ldquo;{category.name}&rdquo;
              </span>
              ? Danh mục này hiện không chứa tài liệu nào (0 tài liệu). Thao tác này sẽ xóa danh mục khỏi danh sách quản lý.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#07164F] dark:text-[#94A3B8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => onConfirmDelete(category.id)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#EF4444] hover:bg-[#DC2626] active:bg-[#B91C1C] text-white shadow-xs transition-colors cursor-pointer"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
