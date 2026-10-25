"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { DocumentCategory, CategoryFormData } from "@/types/documentCategory";
import { useAuth } from "@/lib/authContext";
import { createDocumentCategoryService } from "@/services/documentCategoryService";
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

/** Delay before a search keystroke reloads the list. */
const SEARCH_DEBOUNCE_MS = 300;

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Đã có lỗi xảy ra. Vui lòng thử lại.";

export function CategoriesContent() {
  const { authFetch } = useAuth();
  const service = useMemo(() => createDocumentCategoryService(authFetch), [authFetch]);

  const [categories, setCategories] = useState<DocumentCategory[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");

  // Dialog States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<"create" | "edit">("create");
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory | null>(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<DocumentCategory | null>(null);

  // Toast Notification
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error" = "success") => {
    const id = String(Date.now());
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3500);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setAppliedQuery(searchQuery.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Search runs on the server (accent-insensitive); a late response for an older query is dropped.
  const latestRequest = useRef(0);
  const loadCategories = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setIsLoading(true);
    setLoadError(null);
    try {
      const items = await service.list(appliedQuery);
      if (requestId !== latestRequest.current) return;
      setCategories(items);
      if (!appliedQuery) setTotalCount(items.length);
    } catch (error) {
      if (requestId !== latestRequest.current) return;
      setCategories([]);
      setLoadError(errorMessage(error));
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false);
    }
  }, [service, appliedQuery]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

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

  // Stable callbacks: the dialogs re-register their Escape handlers when these change.
  const closeForm = useCallback(() => setIsFormOpen(false), []);
  const closeDelete = useCallback(() => setIsDeleteOpen(false), []);

  // Errors propagate to the dialogs, which show them next to the input.
  const handleFormSubmit = async (data: CategoryFormData) => {
    if (formMode === "create") {
      const created = await service.create(data);
      showToast(`Đã thêm danh mục "${created.name}" (${created.slug}) thành công!`);
    } else if (selectedCategory) {
      const updated = await service.update(selectedCategory, data);
      showToast(`Đã cập nhật danh mục "${updated.name}" thành công!`);
    }
    setIsFormOpen(false);
    await loadCategories();
  };

  const handleConfirmDelete = async (categoryId: string, moveTo?: string) => {
    const target = deletingCategory;
    await service.remove(categoryId, moveTo);
    setIsDeleteOpen(false);
    showToast(
      moveTo && target
        ? `Đã chuyển ${target.documentCount} tài liệu và xóa danh mục "${target.name}".`
        : `Đã xóa danh mục "${target?.name ?? ""}" thành công!`
    );
    await loadCategories();
  };

  const previewSlug = useCallback(
    (name: string, excludeId?: string) => service.previewSlug(name, excludeId),
    [service]
  );
  const loadMoveTargets = useCallback(() => service.list(), [service]);

  return (
    <>
      <div className="space-y-6 text-left">
        {/* Toast Feedback Notification */}
        {toast && (
          <div
            role={toast.type === "error" ? "alert" : "status"}
            className="fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#07164F] text-white shadow-xl animate-in slide-in-from-top-3 duration-200 border border-[#1E3250]"
          >
            {toast.type === "error" ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Đóng thông báo"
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
            totalCount={totalCount}
            filteredCount={categories.length}
          />

          {/* Categories Table & Mobile Cards */}
          <CategoriesTable
            categories={categories}
            isLoading={isLoading}
            error={loadError}
            onRetry={loadCategories}
            searchQuery={appliedQuery}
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
        onClose={closeForm}
        onSubmit={handleFormSubmit}
        previewSlug={previewSlug}
      />

      <CategoryDeleteDialog
        isOpen={isDeleteOpen}
        category={deletingCategory}
        onClose={closeDelete}
        onConfirmDelete={handleConfirmDelete}
        loadMoveTargets={loadMoveTargets}
      />
    </>
  );
}
