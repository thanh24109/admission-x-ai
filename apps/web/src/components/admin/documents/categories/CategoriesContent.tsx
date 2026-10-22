"use client";

import React, { useState, useMemo } from "react";
import { CheckCircle2, X } from "lucide-react";
import { DocumentCategory, CategoryFormData } from "@/types/documentCategory";
import {
  INITIAL_DOCUMENT_CATEGORIES,
  removeVietnameseAccents,
} from "@/data/documentCategoriesMock";
import { CategoriesHeader } from "./CategoriesHeader";
import { CategorySearch } from "./CategorySearch";
import { CategoriesTable } from "./CategoriesTable";
import { CategoryFormDialog } from "./CategoryFormDialog";
import { CategoryDeleteDialog } from "./CategoryDeleteDialog";

interface ToastMessage {
  id: string;
  message: string;
  type: "success" | "error";
}

export function CategoriesContent() {
  const [categories, setCategories] = useState<DocumentCategory[]>(
    INITIAL_DOCUMENT_CATEGORIES
  );
  const [searchQuery, setSearchQuery] = useState("");

  // Dialog States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory | null>(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<DocumentCategory | null>(null);

  // Toast Notification
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    const id = String(Date.now());
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3500);
  };

  // Filter Categories by Name, Slug, Description (Accent-insensitive)
  const filteredCategories = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return categories;

    const normalizedQuery = removeVietnameseAccents(trimmed).toLowerCase();

    return categories.filter((cat) => {
      const nameMatch = removeVietnameseAccents(cat.name)
        .toLowerCase()
        .includes(normalizedQuery);
      const slugMatch = cat.slug.toLowerCase().includes(normalizedQuery);
      const descMatch = removeVietnameseAccents(cat.description)
        .toLowerCase()
        .includes(normalizedQuery);

      return nameMatch || slugMatch || descMatch;
    });
  }, [categories, searchQuery]);

  // Handlers
  const handleOpenCreate = () => {
    setFormMode("create");
    setSelectedCategory(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (category: DocumentCategory) => {
    setFormMode("edit");
    setSelectedCategory(category);
    setIsFormOpen(true);
  };

  const handleOpenDelete = (category: DocumentCategory) => {
    setDeletingCategory(category);
    setIsDeleteOpen(true);
  };

  const handleFormSubmit = (data: CategoryFormData) => {
    if (formMode === "create") {
      const newCategory: DocumentCategory = {
        ...data,
        id: `cat-${Date.now().toString(36)}`,
        documentCount: 0,
        createdAt: new Date().toISOString().split("T")[0],
      };
      setCategories((prev) => [newCategory, ...prev]);
      showToast(`Đã thêm danh mục "${data.name}" thành công!`);
    } else if (formMode === "edit" && selectedCategory) {
      setCategories((prev) =>
        prev.map((cat) =>
          cat.id === selectedCategory.id
            ? {
                ...cat,
                ...data,
              }
            : cat
        )
      );
      showToast(`Đã cập nhật danh mục "${data.name}" thành công!`);
    }
    setIsFormOpen(false);
  };

  const handleConfirmDelete = (categoryId: string) => {
    const target = categories.find((c) => c.id === categoryId);
    if (!target) return;

    if (target.documentCount > 0) {
      showToast("Không thể xóa danh mục đang có tài liệu học vụ.", "error");
      setIsDeleteOpen(false);
      return;
    }

    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    setIsDeleteOpen(false);
    showToast(`Đã xóa danh mục "${target.name}" thành công!`);
  };

  return (
    <>
      <div className="space-y-6 text-left">
        {/* Toast Feedback Notification */}
        {toast && (
          <div className="fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#07164F] text-white shadow-xl animate-in slide-in-from-top-3 duration-200 border border-[#1E3250]">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 text-white/60 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 1. Page Header (Breadcrumbs, Title, Subtitle, + Thêm danh mục) */}
        <CategoriesHeader onOpenCreate={handleOpenCreate} />

        {/* 2. Category Management Card (Search Bar + Table) */}
        <div className="rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs overflow-hidden">
          {/* Search Toolbar */}
          <CategorySearch
            value={searchQuery}
            onChange={setSearchQuery}
            totalCount={categories.length}
            filteredCount={filteredCategories.length}
          />

          {/* Categories Table & Mobile Cards */}
          <CategoriesTable
            categories={filteredCategories}
            searchQuery={searchQuery}
            onClearSearch={() => setSearchQuery("")}
            onOpenCreate={handleOpenCreate}
            onEdit={handleOpenEdit}
            onDelete={handleOpenDelete}
          />
        </div>
      </div>

      {/* 3. Dialogs (Portaled to body, outside space-y-6 container) */}
      <CategoryFormDialog
        isOpen={isFormOpen}
        mode={formMode}
        initialData={selectedCategory}
        existingCategories={categories}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleFormSubmit}
      />

      <CategoryDeleteDialog
        isOpen={isDeleteOpen}
        category={deletingCategory}
        onClose={() => setIsDeleteOpen(false)}
        onConfirmDelete={handleConfirmDelete}
      />
    </>
  );
}
