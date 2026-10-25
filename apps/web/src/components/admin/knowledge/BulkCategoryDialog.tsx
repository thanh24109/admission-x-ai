"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FolderSync, X } from "lucide-react";
import { CategoryOption } from "@/types/knowledgeDocument";

interface BulkCategoryDialogProps {
  isOpen: boolean;
  selectedCount: number;
  categories: CategoryOption[];
  onClose: () => void;
  onConfirm: (targetCategoryId: string) => void;
}

export function BulkCategoryDialog({
  isOpen,
  selectedCount,
  categories,
  onClose,
  onConfirm,
}: BulkCategoryDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [selectedCatId, setSelectedCatId] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) setSelectedCatId(categories[0]?.id ?? "");
  }, [isOpen, categories]);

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

  if (!isOpen || !mounted) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatId) return;
    onConfirm(selectedCatId);
    onClose();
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
      <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <FolderSync className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#07164F] dark:text-white">
              Đổi danh mục hàng loạt
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Áp dụng cho {selectedCount} tài liệu đã chọn
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Chọn danh mục mới
            </label>
            <select
              value={selectedCatId}
              onChange={(e) => setSelectedCatId(e.target.value)}
              className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              Áp dụng
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
