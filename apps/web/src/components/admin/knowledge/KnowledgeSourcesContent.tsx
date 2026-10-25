"use client";

import React, { useState, useMemo, useCallback } from "react";
import { CheckCircle2, AlertTriangle, AlertCircle, X } from "lucide-react";
import {
  KnowledgeDocument,
  KnowledgeFilterState,
  UploadQueueItem,
} from "@/types/knowledgeDocument";
import {
  INITIAL_KNOWLEDGE_DOCUMENTS,
  KNOWLEDGE_CATEGORIES,
  getDocumentTitle,
} from "@/data/knowledgeDocumentsMock";
import { removeVietnameseAccents } from "@/lib/vietnameseText";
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

interface ToastNotification {
  id: string;
  message: string;
  type: "success" | "error" | "warning";
}

export function KnowledgeSourcesContent() {
  // Main documents state
  const [documents, setDocuments] = useState<KnowledgeDocument[]>(
    INITIAL_KNOWLEDGE_DOCUMENTS
  );

  // Selection state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filter state
  const [filters, setFilters] = useState<KnowledgeFilterState>({
    search: "",
    category: "all",
    fileType: "all",
    status: "all",
    sortBy: "newest",
  });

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

  // Derived Statistics based on mock base (248 total, 236 indexed, 8 pending, 4 failed)
  const initialIndexed = useMemo(
    () => INITIAL_KNOWLEDGE_DOCUMENTS.filter((d) => d.status === "indexed").length,
    []
  );
  const initialPending = useMemo(
    () =>
      INITIAL_KNOWLEDGE_DOCUMENTS.filter(
        (d) => d.status === "pending" || d.status === "processing"
      ).length,
    []
  );
  const initialFailed = useMemo(
    () => INITIAL_KNOWLEDGE_DOCUMENTS.filter((d) => d.status === "failed").length,
    []
  );

  const stats = useMemo(() => {
    const deltaTotal = documents.length - INITIAL_KNOWLEDGE_DOCUMENTS.length;
    const currentTotal = Math.max(0, 248 + deltaTotal);

    const currentIndexedCount = documents.filter((d) => d.status === "indexed").length;
    const deltaIndexed = currentIndexedCount - initialIndexed;
    const currentIndexed = Math.max(0, 236 + deltaIndexed);

    const currentPendingCount = documents.filter(
      (d) => d.status === "pending" || d.status === "processing"
    ).length;
    const deltaPending = currentPendingCount - initialPending;
    const currentPending = Math.max(0, 8 + deltaPending);

    const currentFailedCount = documents.filter((d) => d.status === "failed").length;
    const deltaFailed = currentFailedCount - initialFailed;
    const currentFailed = Math.max(0, 4 + deltaFailed);

    const indexedPercent =
      currentTotal > 0
        ? `${((currentIndexed / currentTotal) * 100).toFixed(1).replace(".", ",")}%`
        : "0%";

    return {
      total: currentTotal,
      totalTrend: "+12,5%",
      indexed: currentIndexed,
      indexedPercent,
      pending: currentPending,
      pendingTrend: "+3,2%",
      failed: currentFailed,
      failedTrend: "+1,6%",
    };
  }, [documents, initialIndexed, initialPending, initialFailed]);

  // Handle Filter Change and reset to page 1
  const handleFilterChange = (newFilters: Partial<KnowledgeFilterState>) => {
    setFilters((prev) => ({ ...prev, ...newFilters }));
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setFilters({
      search: "",
      category: "all",
      fileType: "all",
      status: "all",
      sortBy: "newest",
    });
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

  // Filtered & Sorted Documents
  const filteredDocuments = useMemo(() => {
    let result = [...documents];

    // 1. Search Query (Accent-insensitive & case-insensitive)
    const query = filters.search.trim();
    if (query) {
      const normalizedQuery = removeVietnameseAccents(query).toLowerCase();
      result = result.filter((doc) => {
        const nameMatch = removeVietnameseAccents(`${doc.title ?? ""} ${doc.filename}`)
          .toLowerCase()
          .includes(normalizedQuery);
        const descMatch = removeVietnameseAccents(doc.description || "")
          .toLowerCase()
          .includes(normalizedQuery);
        const catMatch = removeVietnameseAccents(doc.categoryName)
          .toLowerCase()
          .includes(normalizedQuery);
        const kwMatch = doc.keywords?.some((k) =>
          removeVietnameseAccents(k).toLowerCase().includes(normalizedQuery)
        );
        return nameMatch || descMatch || catMatch || kwMatch;
      });
    }

    // 2. Category Filter
    if (filters.category !== "all") {
      result = result.filter((doc) => doc.categoryId === filters.category);
    }

    // 3. File Type Filter
    if (filters.fileType !== "all") {
      result = result.filter((doc) => doc.fileType === filters.fileType);
    }

    // 4. Status Filter
    if (filters.status !== "all") {
      result = result.filter((doc) => doc.status === filters.status);
    }

    // 5. Sorting
    result.sort((a, b) => {
      switch (filters.sortBy) {
        case "newest":
          return b.uploadedAt.localeCompare(a.uploadedAt);
        case "oldest":
          return a.uploadedAt.localeCompare(b.uploadedAt);
        case "name_asc":
          return getDocumentTitle(a).localeCompare(getDocumentTitle(b), "vi");
        case "name_desc":
          return getDocumentTitle(b).localeCompare(getDocumentTitle(a), "vi");
        case "size_asc":
          return a.fileSizeBytes - b.fileSizeBytes;
        case "size_desc":
          return b.fileSizeBytes - a.fileSizeBytes;
        default:
          return 0;
      }
    });

    return result;
  }, [documents, filters]);

  // Paginated records
  const paginatedDocuments = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredDocuments.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredDocuments, currentPage]);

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
        />

        <KnowledgePagination
          currentPage={currentPage}
          totalItems={filteredDocuments.length}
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
