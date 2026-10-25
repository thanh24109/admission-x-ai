"use client";

import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { CheckCircle2, AlertTriangle, AlertCircle, X } from "lucide-react";
import {
  CategoryOption,
  KnowledgeDocument,
  KnowledgeFilterState,
  KnowledgeStatsData,
  UploadQueueItem,
} from "@/types/knowledgeDocument";
import { KNOWLEDGE_CATEGORIES, getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import { ApiError } from "@/lib/apiClient";
import { useAuth } from "@/lib/authContext";
import { EMPTY_STATS, totalPages } from "@/lib/knowledgeDocuments";
import { createDocumentCategoryService } from "@/services/documentCategoryService";
import { createKnowledgeDocumentService } from "@/services/knowledgeDocumentService";
import { KnowledgeSourcesHeader } from "./KnowledgeSourcesHeader";
import { KnowledgeStatistics } from "./KnowledgeStatistics";
import { UploadDocumentDialog } from "./UploadDocumentDialog";
import { KnowledgeFilters } from "./KnowledgeFilters";
import { KnowledgeDocumentsTable } from "./KnowledgeDocumentsTable";
import { KnowledgePagination } from "./KnowledgePagination";
import { EditDocumentDialog } from "./EditDocumentDialog";
import { DeleteDocumentDialog } from "./DeleteDocumentDialog";
import { BulkCategoryDialog } from "./BulkCategoryDialog";
import { BulkDeleteDialog } from "./BulkDeleteDialog";
import { PreviewDocumentDialog } from "./PreviewDocumentDialog";

const PAGE_SIZE = 5;
const SEARCH_DEBOUNCE_MS = 300;

const DEFAULT_FILTERS: KnowledgeFilterState = {
  search: "",
  category: "all",
  fileType: "all",
  status: "all",
  sortBy: "newest",
};

function errorMessage(error: unknown, fallback = "Không tải được danh sách tài liệu."): string {
  return error instanceof ApiError ? error.message : fallback;
}

interface ToastNotification {
  id: string;
  message: string;
  type: "success" | "error" | "warning";
}

export function KnowledgeSourcesContent() {
  const { authFetch, user } = useAuth();
  const service = useMemo(() => createKnowledgeDocumentService(authFetch), [authFetch]);
  const categoryService = useMemo(() => createDocumentCategoryService(authFetch), [authFetch]);
  const isAdmin = user?.role === "ADMIN";

  // Toast notification
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" | "warning" = "success") => {
      const id = String(Date.now());
      setToast({ id, message, type });
      setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 4000);
    },
    []
  );

  // Current page of documents, as returned by the API
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stats, setStats] = useState<KnowledgeStatsData>(EMPTY_STATS);
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  // Selection state (ids may span several pages)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filter state; the search box is applied after a short pause
  const [filters, setFilters] = useState<KnowledgeFilterState>(DEFAULT_FILTERS);
  const [appliedSearch, setAppliedSearch] = useState("");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);

  // Dialog States
  const [editingDoc, setEditingDoc] = useState<KnowledgeDocument | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const [deletingDoc, setDeletingDoc] = useState<KnowledgeDocument | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const [previewingDoc, setPreviewingDoc] = useState<KnowledgeDocument | null>(null);
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState(false);

  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const closeUploadDialog = useCallback(() => setIsUploadDialogOpen(false), []);

  const [isBulkCategoryOpen, setIsBulkCategoryOpen] = useState(false);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(filters.search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const queryFilters = useMemo(
    () => ({ ...filters, search: appliedSearch }),
    [filters, appliedSearch]
  );

  // Filtering, sorting and paging run on the server; a late response for an older query is dropped.
  const latestRequest = useRef(0);
  const loadDocuments = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setIsLoading(true);
    setLoadError(null);
    try {
      const page = await service.list(queryFilters, currentPage, PAGE_SIZE);
      if (requestId !== latestRequest.current) return;
      const lastPage = totalPages(page.total, PAGE_SIZE);
      if (currentPage > lastPage) {
        // The page emptied (e.g. after deleting its last rows): show the last one instead.
        setCurrentPage(lastPage);
        return;
      }
      setDocuments(page.items);
      setTotalItems(page.total);
    } catch (error) {
      if (requestId !== latestRequest.current) return;
      setDocuments([]);
      setTotalItems(0);
      setLoadError(errorMessage(error));
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false);
    }
  }, [service, queryFilters, currentPage]);

  const loadStats = useCallback(async () => {
    try {
      setStats(await service.stats());
    } catch {
      // The table shows the load error; the cards keep their last values.
    }
  }, [service]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    categoryService
      .list()
      .then((items) => setCategories(items.map(({ id, name }) => ({ id, name }))))
      .catch((error) => showToast(errorMessage(error, "Không tải được danh mục tài liệu."), "error"));
  }, [categoryService, showToast]);

  // Handle Filter Change and reset to page 1
  const handleFilterChange = (newFilters: Partial<KnowledgeFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setAppliedSearch("");
    setCurrentPage(1);
  };

  const isFiltered = useMemo(() => {
    return (
      filters.search.trim() !== "" ||
      filters.category !== "all" ||
      filters.fileType !== "all" ||
      filters.status !== "all" ||
      filters.sortBy !== "newest"
    );
  }, [filters]);

  const paginatedDocuments = documents;

  // Selection handlers
  const handleSelectRow = (id: string, selected: boolean) => {
    setSelectedIds((prev) =>
      selected ? [...prev, id] : prev.filter((item) => item !== id)
    );
  };

  const handleSelectAllPage = (selected: boolean) => {
    const pageIds = paginatedDocuments.map((doc) => doc.id);
    if (selected) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    }
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  // Upload Handlers
  const handleFilesSubmitted = (validItems: UploadQueueItem[]) => {
    const now = new Date();
    const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    const newDocs: KnowledgeDocument[] = validItems.map((item, index) => {
      const categoryObj =
        KNOWLEDGE_CATEGORIES.find((c) => c.id === item.categoryId) ||
        KNOWLEDGE_CATEGORIES[0];

      return {
        id: `kdoc-${Date.now()}-${index}`,
        title: item.title,
        filename: item.name,
        description: `Tài liệu vừa tải lên thuộc danh mục ${categoryObj.name}. Đang chờ quy trình vector indexing.`,
        categoryId: categoryObj.id,
        categoryName: categoryObj.name,
        fileType: item.fileType as KnowledgeDocument["fileType"],
        fileSizeBytes: item.sizeBytes,
        status: "pending",
        uploadedAt: formattedDate,
      };
    });

    setDocuments((prev) => [...newDocs, ...prev]);
    showToast(
      `Đã thêm ${newDocs.length} tài liệu vào kho tri thức (mô phỏng frontend). Backend indexing sẽ được tích hợp ở Phase B.`,
      "success"
    );
  };

  // Document action handlers
  const handleOpenEdit = (doc: KnowledgeDocument) => {
    setEditingDoc(doc);
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = (
    id: string,
    updatedData: {
      title: string;
      description: string;
      categoryId: string;
      keywords: string[];
    }
  ) => {
    const categoryObj =
      KNOWLEDGE_CATEGORIES.find((c) => c.id === updatedData.categoryId) ||
      KNOWLEDGE_CATEGORIES[0];

    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === id
          ? {
              ...doc,
              title: updatedData.title,
              description: updatedData.description,
              categoryId: categoryObj.id,
              categoryName: categoryObj.name,
              keywords: updatedData.keywords,
            }
          : doc
      )
    );
    showToast(`Đã cập nhật thông tin tài liệu "${updatedData.title}" thành công!`);
  };

  const handleOpenDelete = (doc: KnowledgeDocument) => {
    setDeletingDoc(doc);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = (id: string) => {
    const target = documents.find((d) => d.id === id);
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    showToast(
      `Đã xóa tài liệu "${target ? getDocumentTitle(target) : ""}" khỏi danh sách tri thức!`,
      "success"
    );
  };

  const handleOpenChangeCategory = (doc: KnowledgeDocument) => {
    setEditingDoc(doc);
    setIsEditDialogOpen(true);
  };

  const handleOpenPreview = (doc: KnowledgeDocument) => {
    setPreviewingDoc(doc);
    setIsPreviewDialogOpen(true);
  };

  const handleDownload = (doc: KnowledgeDocument) => {
    if (doc.fileUrl) {
      const link = window.document.createElement("a");
      link.href = doc.fileUrl;
      link.download = doc.filename;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      showToast(`Đang tải tệp "${doc.filename}"...`);
    } else {
      // Simulate demo download
      showToast(
        `Đang khởi tạo tệp mẫu "${doc.filename}". (Dữ liệu mô phỏng frontend)`,
        "warning"
      );
    }
  };

  // Bulk Handlers
  const handleBulkChangeCategoryConfirm = (targetCategoryId: string) => {
    const targetCat =
      KNOWLEDGE_CATEGORIES.find((c) => c.id === targetCategoryId) ||
      KNOWLEDGE_CATEGORIES[0];

    setDocuments((prev) =>
      prev.map((doc) =>
        selectedIds.includes(doc.id)
          ? {
              ...doc,
              categoryId: targetCat.id,
              categoryName: targetCat.name,
            }
          : doc
      )
    );

    showToast(
      `Đã chuyển ${selectedIds.length} tài liệu sang danh mục "${targetCat.name}".`
    );
    setSelectedIds([]);
  };

  const handleBulkDeleteConfirm = () => {
    const count = selectedIds.length;
    setDocuments((prev) => prev.filter((doc) => !selectedIds.includes(doc.id)));
    setSelectedIds([]);
    showToast(`Đã xóa ${count} tài liệu khỏi danh sách tri thức!`);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification Container */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border text-xs sm:text-sm font-medium animate-in slide-in-from-top-3 duration-200 bg-white dark:bg-[#0A1730] text-[#07164F] dark:text-white border-[#E3ECF8] dark:border-[#1E3250]"
        >
          {toast.type === "success" && (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          )}
          {toast.type === "warning" && (
            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          )}
          {toast.type === "error" && (
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. Page Header (Breadcrumb, Title, Description) */}
      <KnowledgeSourcesHeader onUploadClick={() => setIsUploadDialogOpen(true)} />

      {/* 2. Statistics Cards (4 Compact KPI Cards) */}
      <KnowledgeStatistics stats={stats} />

      {/* 3. Document Filters Toolbar */}
      <KnowledgeFilters
        filters={filters}
        categories={categories}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        isFiltered={isFiltered}
      />

      {/* 4. Documents Management Table & Pagination */}
      <div className="space-y-0">
        <KnowledgeDocumentsTable
          documents={paginatedDocuments}
          selectedIds={selectedIds}
          onSelectAllPage={handleSelectAllPage}
          onSelectRow={handleSelectRow}
          onClearSelection={handleClearSelection}
          onBulkChangeCategory={() => setIsBulkCategoryOpen(true)}
          onBulkDelete={() => setIsBulkDeleteOpen(true)}
          onPreview={handleOpenPreview}
          onDownload={handleDownload}
          onEdit={handleOpenEdit}
          onChangeCategory={handleOpenChangeCategory}
          onDelete={handleOpenDelete}
          onResetFilters={handleResetFilters}
          isFiltered={isFiltered}
          canDelete={isAdmin}
          isLoading={isLoading}
          error={loadError}
          onRetry={loadDocuments}
        />

        <KnowledgePagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={PAGE_SIZE}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </div>

      {/* Dialogs */}
      <UploadDocumentDialog
        isOpen={isUploadDialogOpen}
        onClose={closeUploadDialog}
        onFilesSubmitted={handleFilesSubmitted}
        showToast={showToast}
      />
      <EditDocumentDialog
        isOpen={isEditDialogOpen}
        document={editingDoc}
        onClose={() => {
          setIsEditDialogOpen(false);
          setEditingDoc(null);
        }}
        onSave={handleSaveEdit}
      />

      <DeleteDocumentDialog
        isOpen={isDeleteDialogOpen}
        document={deletingDoc}
        onClose={() => {
          setIsDeleteDialogOpen(false);
          setDeletingDoc(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      <BulkCategoryDialog
        isOpen={isBulkCategoryOpen}
        selectedCount={selectedIds.length}
        onClose={() => setIsBulkCategoryOpen(false)}
        onConfirm={handleBulkChangeCategoryConfirm}
      />

      <BulkDeleteDialog
        isOpen={isBulkDeleteOpen}
        selectedCount={selectedIds.length}
        onClose={() => setIsBulkDeleteOpen(false)}
        onConfirm={handleBulkDeleteConfirm}
      />

      <PreviewDocumentDialog
        isOpen={isPreviewDialogOpen}
        document={previewingDoc}
        onClose={() => {
          setIsPreviewDialogOpen(false);
          setPreviewingDoc(null);
        }}
        onDownload={handleDownload}
      />
    </div>
  );
}
