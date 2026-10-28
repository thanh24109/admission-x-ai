"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Edit, Save, Loader2 } from "lucide-react";
import { CategoryOption, KnowledgeDocument } from "@/types/knowledgeDocument";
import { getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { ApiError } from "@/lib/apiClient";
import { TITLE_MAX_LENGTH } from "@/lib/knowledgeDocuments";

interface EditDocumentDialogProps {
  isOpen: boolean;
  document: KnowledgeDocument | null;
  categories: CategoryOption[];
  onClose: () => void;
  /** Rejects with ApiError on failure; the dialog then stays open and shows the message. */
  onSave: (
    id: string,
    updatedData: {
      title: string;
      description: string;
      categoryId: string;
      keywords: string[];
    }
  ) => Promise<void>;
}

export function EditDocumentDialog({
  isOpen,
  document,
  categories,
  onClose,
  onSave,
}: EditDocumentDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [keywordsStr, setKeywordsStr] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen || !document) return;
    setTitle(getDocumentTitle(document));
    setDescription(document.description || "");
    setCategoryId(document.categoryId);
    setKeywordsStr(document.keywords?.join(", ") || "");
    setError(null);
    setIsSaving(false);
  }, [isOpen, document]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Tiêu đề không được để trống.");
      return;
    }

    const keywords = keywordsStr
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k.length > 0);

    setIsSaving(true);
    setError(null);
    try {
      await onSave(document.id, {
        title: trimmedTitle,
        description: description.trim(),
        categoryId,
        keywords,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Không lưu được thay đổi. Vui lòng thử lại."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#0866F5] dark:text-blue-400">
              <Edit className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="edit-dialog-title"
                className="text-base font-bold text-[#07164F] dark:text-white"
              >
                Chỉnh sửa thông tin tài liệu
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Cập nhật tiêu đề, mô tả và phân loại danh mục
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-600 dark:text-rose-400 text-xs font-medium">
              {error}
            </div>
          )}

          {/* Tên hiển thị */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Tiêu đề <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              maxLength={TITLE_MAX_LENGTH}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all"
              placeholder="Nhập tiêu đề tài liệu..."
            />
          </div>

          {/* Danh mục */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Danh mục học vụ <span className="text-rose-500">*</span>
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Mô tả */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Mô tả tóm tắt
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all"
              placeholder="Mô tả nội dung chính của tài liệu phục vụ truy xuất RAG..."
            />
          </div>

          {/* Từ khóa */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Từ khóa (phân cách bằng dấu phẩy)
            </label>
            <input
              type="text"
              value={keywordsStr}
              onChange={(e) => setKeywordsStr(e.target.value)}
              className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all"
              placeholder="Ví dụ: quy chế, tín chỉ, đăng ký môn..."
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E3ECF8] dark:border-[#1E3250]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{isSaving ? "Đang lưu..." : "Lưu thay đổi"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    window.document.body
  );
}
