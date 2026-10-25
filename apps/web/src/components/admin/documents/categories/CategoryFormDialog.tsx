"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link2, X } from "lucide-react";
import { DocumentCategory, CategoryFormData } from "@/types/documentCategory";
import { ApiError } from "@/lib/apiClient";
import { normalizeName } from "@/lib/documentCategories";
import { slugifyVietnamese } from "@/lib/vietnameseText";

const NAME_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 500;
/** API error codes that belong to the name field. */
const NAME_ERRORS = new Set(["name_taken", "invalid_name", "slug_taken"]);

interface CategoryFormDialogProps {
  isOpen: boolean;
  mode: "create" | "edit";
  initialData?: DocumentCategory | null;
  onClose: () => void;
  /** Rejects with ApiError on failure; the dialog then stays open and shows the error. */
  onSubmit: (data: CategoryFormData) => Promise<void>;
  /** Slug the server would assign (adds -2, -3, ... on conflicts). */
  previewSlug: (name: string, excludeId?: string) => Promise<string>;
}

export function CategoryFormDialog({
  isOpen,
  mode,
  initialData,
  onClose,
  onSubmit,
  previewSlug,
}: CategoryFormDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; form?: string }>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, isSubmitting]);

  useEffect(() => {
    if (isOpen) {
      setName(mode === "edit" && initialData ? initialData.name : "");
      setDescription(mode === "edit" && initialData ? initialData.description : "");
      setSlug(mode === "edit" && initialData ? initialData.slug : "");
      setErrors({});
    }
  }, [isOpen, mode, initialData]);

  // Slug preview: the local slugify right away, then the server's answer (which knows about
  // conflicts). The server generates the stored slug; it is never sent from here.
  useEffect(() => {
    if (!isOpen) return;
    const cleanName = normalizeName(name);
    if (mode === "edit" && initialData && cleanName === initialData.name) {
      setSlug(initialData.slug);
      return;
    }
    const local = slugifyVietnamese(cleanName);
    setSlug(local);
    if (!local) return;
    let current = true;
    const timer = setTimeout(() => {
      previewSlug(cleanName, initialData?.id)
        .then((serverSlug) => {
          if (current) setSlug(serverSlug);
        })
        .catch(() => {
          // Keep the local preview; the server still decides on save.
        });
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [isOpen, mode, name, initialData, previewSlug]);

  if (!isOpen || !mounted) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const validate = (): boolean => {
    const cleanName = normalizeName(name);
    if (!cleanName) {
      setErrors({ name: "Vui lòng nhập tên danh mục." });
      return false;
    }
    if (!slugifyVietnamese(cleanName)) {
      setErrors({ name: "Tên danh mục phải chứa ít nhất một chữ cái hoặc chữ số." });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await onSubmit({ name: normalizeName(name), description: description.trim() });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Không lưu được danh mục.";
      if (error instanceof ApiError && NAME_ERRORS.has(error.code)) {
        setErrors({ name: message });
      } else {
        setErrors({ form: message });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const titleText = mode === "create" ? "Thêm danh mục tài liệu" : "Chỉnh sửa danh mục tài liệu";
  const submitText = mode === "create" ? "Tạo danh mục" : "Lưu thay đổi";
  const slugChanged = mode === "edit" && initialData && slug && slug !== initialData.slug;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0 }}
      className="fixed inset-0 z-50 m-0 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto scrollbar-thin">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Đóng"
          className="absolute top-5 right-5 p-1 rounded-lg text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="mb-5">
          <h2
            id="category-dialog-title"
            className="text-lg sm:text-xl font-bold text-[#07164F] dark:text-white"
          >
            {titleText}
          </h2>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
            {mode === "create"
              ? "Tạo mới nhóm tài liệu học vụ để phân loại nội dung chính thức."
              : `Cập nhật thông tin của danh mục "${initialData?.name}".`}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-left" noValidate>
          {/* 1. Tên danh mục */}
          <div className="space-y-1.5">
            <label
              htmlFor="category-name"
              className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]"
            >
              Tên danh mục <span className="text-red-500">*</span>
            </label>
            <input
              id="category-name"
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ví dụ: Quy chế đào tạo"
              maxLength={NAME_MAX_LENGTH}
              autoFocus
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "category-name-error" : undefined}
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 transition-all ${
                errors.name
                  ? "border-red-500 focus:ring-red-400/30"
                  : "border-[#CBD5E1] dark:border-[#1E3250] focus:ring-[#0866F5]/30 focus:border-[#0866F5]"
              }`}
            />
            {errors.name && (
              <p id="category-name-error" className="text-[11px] text-red-500">
                {errors.name}
              </p>
            )}
          </div>

          {/* 2. Mã danh mục (slug) — generated, read-only */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]">
                Mã danh mục (slug)
              </span>
              <span className="text-[11px] text-[#0866F5] dark:text-[#3B82F6] font-medium">
                Tự động tạo từ tên
              </span>
            </div>
            <div
              aria-live="polite"
              className="flex items-center gap-2 w-full px-3.5 py-2.5 font-mono text-xs sm:text-sm rounded-xl bg-[#F1F5F9] dark:bg-[#0C1B38] border border-dashed border-[#CBD5E1] dark:border-[#1E3250] text-[#475569] dark:text-[#94A3B8] min-h-[42px]"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{slug || "—"}</span>
            </div>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
              {slugChanged
                ? "Đổi tên sẽ đổi slug. Tài liệu vẫn gắn với danh mục (liên kết theo mã định danh), nhưng đường dẫn lọc theo slug cũ sẽ không còn dùng được."
                : "Dùng cho đường dẫn lọc tài liệu. Hệ thống thêm hậu tố -2, -3… nếu slug đã tồn tại."}
            </p>
          </div>

          {/* 3. Mô tả */}
          <div className="space-y-1.5">
            <label
              htmlFor="category-description"
              className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]"
            >
              Mô tả ngắn
            </label>
            <textarea
              id="category-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={DESCRIPTION_MAX_LENGTH}
              placeholder="Tóm tắt nội dung văn bản thuộc danh mục này..."
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#CBD5E1] dark:border-[#1E3250] text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] resize-none transition-all"
            />
            <p className="text-[11px] text-[#94A3B8] text-right">
              {description.length}/{DESCRIPTION_MAX_LENGTH}
            </p>
          </div>

          {errors.form && (
            <p
              role="alert"
              className="text-[11px] text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-lg px-3 py-2"
            >
              {errors.form}
            </p>
          )}

          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3ECF8] dark:border-[#1E3250]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#07164F] dark:text-[#94A3B8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? "Đang lưu..." : submitText}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
