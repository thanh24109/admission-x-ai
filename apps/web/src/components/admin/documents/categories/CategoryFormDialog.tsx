"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { DocumentCategory, CategoryFormData } from "@/types/documentCategory";
import { slugifyVietnamese } from "@/data/documentCategoriesMock";

interface CategoryFormDialogProps {
  isOpen: boolean;
  mode: "create" | "edit";
  initialData?: DocumentCategory | null;
  existingCategories: DocumentCategory[];
  onClose: () => void;
  onSubmit: (data: CategoryFormData) => void;
}

export function CategoryFormDialog({
  isOpen,
  mode,
  initialData,
  existingCategories,
  onClose,
  onSubmit,
}: CategoryFormDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(false);

  // Errors
  const [errors, setErrors] = useState<{
    name?: string;
    slug?: string;
  }>({});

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

  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && initialData) {
        setName(initialData.name);
        setSlug(initialData.slug);
        setDescription(initialData.description);
        setIsSlugManuallyEdited(true);
      } else {
        setName("");
        setSlug("");
        setDescription("");
        setIsSlugManuallyEdited(false);
      }
      setErrors({});
    }
  }, [isOpen, mode, initialData]);

  if (!isOpen || !mounted) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }));
    }
    // Auto-generate slug if not manually edited by user
    if (!isSlugManuallyEdited && mode === "create") {
      setSlug(slugifyVietnamese(val));
      if (errors.slug) {
        setErrors((prev) => ({ ...prev, slug: undefined }));
      }
    }
  };

  const handleSlugChange = (val: string) => {
    setIsSlugManuallyEdited(true);
    setSlug(val.toLowerCase().trim());
    if (errors.slug) {
      setErrors((prev) => ({ ...prev, slug: undefined }));
    }
  };

  const validate = (): boolean => {
    const newErrors: { name?: string; slug?: string } = {};

    if (!name.trim()) {
      newErrors.name = "Vui lòng nhập tên danh mục.";
    }

    const cleanSlug = slug.trim();
    if (!cleanSlug) {
      newErrors.slug = "Vui lòng nhập mã danh mục (slug).";
    } else if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      newErrors.slug = "Mã slug chỉ được chứa chữ thường không dấu, số và dấu gạch nối (ví dụ: quy-che-dao-tao).";
    } else {
      // Check slug uniqueness
      const isDuplicate = existingCategories.some(
        (cat) =>
          cat.slug.toLowerCase() === cleanSlug.toLowerCase() &&
          (mode === "create" || cat.id !== initialData?.id)
      );
      if (isDuplicate) {
        newErrors.slug = `Mã slug "${cleanSlug}" đã tồn tại. Vui lòng chọn mã khác.`;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    onSubmit({
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim(),
    });
  };

  const titleText = mode === "create" ? "Thêm danh mục tài liệu" : "Chỉnh sửa danh mục tài liệu";
  const submitText = mode === "create" ? "Tạo danh mục" : "Lưu thay đổi";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0 }}
      className="fixed inset-0 z-50 m-0 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 sm:p-7 max-h-[90vh] overflow-y-auto scrollbar-thin">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-1 rounded-lg text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer"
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
              : `Cập nhật thông tin và giao diện hiển thị của danh mục "${initialData?.name}".`}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          {/* 1. Tên danh mục */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]">
              Tên danh mục <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Ví dụ: Quy chế đào tạo"
              className={`w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 transition-all ${
                errors.name
                  ? "border-red-500 focus:ring-red-400/30"
                  : "border-[#CBD5E1] dark:border-[#1E3250] focus:ring-[#0866F5]/30 focus:border-[#0866F5]"
              }`}
            />
            {errors.name && <p className="text-[11px] text-red-500">{errors.name}</p>}
          </div>

          {/* 2. Mã danh mục (slug) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]">
                Mã danh mục (slug) <span className="text-red-500">*</span>
              </label>
              {!isSlugManuallyEdited && mode === "create" && (
                <span className="text-[11px] text-[#0866F5] dark:text-[#3B82F6] font-medium">
                  Tự động tạo từ tên
                </span>
              )}
            </div>
            <input
              type="text"
              value={slug}
              onChange={(e) => handleSlugChange(e.target.value)}
              placeholder="quy-che-dao-tao"
              className={`w-full px-3.5 py-2.5 font-mono text-xs sm:text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 transition-all ${
                errors.slug
                  ? "border-red-500 focus:ring-red-400/30"
                  : "border-[#CBD5E1] dark:border-[#1E3250] focus:ring-[#0866F5]/30 focus:border-[#0866F5]"
              }`}
            />
            {errors.slug && <p className="text-[11px] text-red-500">{errors.slug}</p>}
          </div>

          {/* 3. Mô tả */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#07164F] dark:text-[#E2E8F0]">
              Mô tả ngắn
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tóm tắt nội dung văn bản thuộc danh mục này..."
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-[#F8FAFC] dark:bg-[#071328] border border-[#CBD5E1] dark:border-[#1E3250] text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] resize-none transition-all"
            />
          </div>



          {/* Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E3ECF8] dark:border-[#1E3250]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#07164F] dark:text-[#94A3B8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#122A4E] transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white shadow-xs transition-colors cursor-pointer"
            >
              {submitText}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
