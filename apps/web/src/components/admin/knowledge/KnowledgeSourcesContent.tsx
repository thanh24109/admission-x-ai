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
import {
  INITIAL_KNOWLEDGE_DOCUMENTS,
  KNOWLEDGE_CATEGORIES,
  getDocumentTitle,
} from "@/data/knowledgeDocumentsMock";
import { ApiError } from "@/lib/apiClient";
import { useAuth } from "@/lib/authContext";
import { EMPTY_STATS, totalPages } from "@/lib/knowledgeDocuments";
import { KNOWLEDGE_DEMO_MODE } from "@/lib/knowledgeDemo";
import type { DocumentEditData } from "@/lib/knowledgeDocuments";
import { createDocumentCategoryService } from "@/services/documentCategoryService";
import { createKnowledgeDocumentService } from "@/services/knowledgeDocumentService";
import { createIngestionService } from "@/services/ingestionService";
import { DemoBulkAction, demoKnowledgeDocumentService } from "@/services/mockKnowledgeDocumentService";
import { SampleDataNotice } from "@/components/admin/documents/detail/SampleDataNotice";
import { KnowledgeSourcesHeader } from "./KnowledgeSourcesHeader";
import { KnowledgeStatistics } from "./KnowledgeStatistics";
import { KnowledgeValidityStrip } from "./KnowledgeValidityStrip";
import { UploadDocumentDialog } from "./UploadDocumentDialog";
import { DocumentPreviewDialog } from "./DocumentPreviewDialog";
import { KnowledgeStatusTabs } from "./KnowledgeStatusTabs";
import { KnowledgeFilters } from "./KnowledgeFilters";
import { KnowledgeBulkActionBar } from "./KnowledgeBulkActionBar";
import { KnowledgeDocumentsTable } from "./KnowledgeDocumentsTable";
import { KnowledgePagination } from "./KnowledgePagination";
import { EditDocumentDialog } from "./EditDocumentDialog";
import { DeleteDocumentDialog } from "./DeleteDocumentDialog";
import { BulkCategoryDialog } from "./BulkCategoryDialog";
import { BulkDeleteDialog } from "./BulkDeleteDialog";
import { useDocumentExtraction } from "./useDocumentExtraction";

// The list artboard shows 7 rows a page ("Hiển thị 1–7 trong 45 tài liệu").
const PAGE_SIZE = KNOWLEDGE_DEMO_MODE ? 7 : 5;

/** Demo mode: documents an upload can replace ("Thay thế cho văn bản"). */
const DEMO_REPLACE_OPTIONS = INITIAL_KNOWLEDGE_DOCUMENTS.filter(
  (doc) => !doc.sample?.hiddenFromList && doc.sample?.stage !== "attachment"
).map(getDocumentTitle);
const SEARCH_DEBOUNCE_MS = 300;
// While a document of the page is being extracted, the list refreshes itself this often.
const EXTRACTION_POLL_MS = 4000;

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
  const service = useMemo(
    () => (KNOWLEDGE_DEMO_MODE ? demoKnowledgeDocumentService : createKnowledgeDocumentService(authFetch)),
    [authFetch]
  );
  const categoryService = useMemo(() => createDocumentCategoryService(authFetch), [authFetch]);
  const ingestionService = useMemo(() => createIngestionService(authFetch), [authFetch]);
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

  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const closeUploadDialog = useCallback(() => setIsUploadDialogOpen(false), []);

  const [previewDoc, setPreviewDoc] = useState<KnowledgeDocument | null>(null);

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
  const loadDocuments = useCallback(async (silent = false) => {
    const requestId = ++latestRequest.current;
    if (!silent) setIsLoading(true);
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
    if (KNOWLEDGE_DEMO_MODE) {
      setCategories(KNOWLEDGE_CATEGORIES);
      return;
    }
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
      filters.sortBy !== "newest" ||
      (filters.docType ?? "all") !== "all" ||
      (filters.validity ?? "all") !== "all" ||
      (filters.origin ?? "all") !== "all" ||
      (filters.documentValidity ?? "all") !== "all"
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

  const refresh = useCallback(() => {
    loadDocuments();
    loadStats();
  }, [loadDocuments, loadStats]);

  // Follow running extractions without a loading flash; stops once none is left on the page.
  const hasRunningExtraction = documents.some(
    (doc) => doc.pipeline?.extractionStatus === "extracting"
  );
  useEffect(() => {
    if (KNOWLEDGE_DEMO_MODE || !hasRunningExtraction) return;
    const timer = setInterval(() => {
      loadDocuments(true);
      loadStats();
    }, EXTRACTION_POLL_MS);
    return () => clearInterval(timer);
  }, [hasRunningExtraction, loadDocuments, loadStats]);

  const extraction = useDocumentExtraction(ingestionService, showToast, refresh);

  const actionError = (error: unknown) =>
    showToast(errorMessage(error, "Thao tác không thành công. Vui lòng thử lại."), "error");

  // Upload: files are sent one by one; refused files stay in the dialog with the server's reason.
  const handleFilesSubmitted = async (
    validItems: UploadQueueItem[]
  ): Promise<Record<string, string>> => {
    const failures: Record<string, string> = {};
    let uploaded = 0;
    for (const item of validItems) {
      try {
        const created = await service.upload({
          file: item.file,
          fileName: item.name,
          title: item.title,
          categoryId: item.categoryId,
          description: item.description,
          keywords: item.keywordsText.split(","),
        });
        if (KNOWLEDGE_DEMO_MODE && item.details) {
          await demoKnowledgeDocumentService.applyUploadDetails(created.id, item.details);
        }
        uploaded += 1;
      } catch (error) {
        failures[item.id] = errorMessage(error, "Không tải lên được tệp này.");
      }
    }
    if (uploaded > 0) {
      setCurrentPage(1);
      refresh();
      showToast(
        `Đã tải lên ${uploaded} tài liệu. Tài liệu đang chờ xử lý để đưa vào kho tri thức.`
      );
    }
    if (Object.keys(failures).length > 0) {
      showToast(`${Object.keys(failures).length} tệp chưa tải lên được, xem lý do trong hộp thoại.`, "error");
    }
    return failures;
  };

  // Document action handlers
  const handleOpenEdit = (doc: KnowledgeDocument) => {
    setEditingDoc(doc);
    setIsEditDialogOpen(true);
  };

  // Errors propagate to the dialog, which stays open and shows them.
  const handleSaveEdit = async (id: string, updatedData: DocumentEditData) => {
    const original = documents.find((doc) => doc.id === id) ?? editingDoc;
    if (!original) return;
    const updated = await service.update(original, updatedData);
    showToast(`Đã cập nhật thông tin tài liệu "${getDocumentTitle(updated)}".`);
    refresh();
  };

  const handleOpenDelete = (doc: KnowledgeDocument) => {
    setDeletingDoc(doc);
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async (id: string) => {
    const target = documents.find((d) => d.id === id);
    try {
      await service.remove(id);
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      showToast(`Đã xóa tài liệu "${target ? getDocumentTitle(target) : ""}" khỏi kho tri thức.`);
      refresh();
    } catch (error) {
      actionError(error);
    }
  };

  const handleOpenChangeCategory = (doc: KnowledgeDocument) => {
    setEditingDoc(doc);
    setIsEditDialogOpen(true);
  };

  // The eye icon opens the preview dialog (PDF, images and DOCX are shown in the page).
  const handleOpenFile = (doc: KnowledgeDocument) => setPreviewDoc(doc);
  const closePreview = useCallback(() => setPreviewDoc(null), []);
  const loadPreviewUrl = useCallback(
    async (doc: KnowledgeDocument) => (await service.fileUrl(doc.id, true)).url,
    [service]
  );
  const previewError = useCallback(
    (error: unknown) => errorMessage(error, "Không mở được tài liệu. Vui lòng thử lại."),
    []
  );

  const handleDownload = async (doc: KnowledgeDocument) => {
    try {
      const { url, fileName } = await service.fileUrl(doc.id);
      // The signed URL carries `download=<name>`, so the browser saves the file in place.
      const link = window.document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.rel = "noopener";
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      showToast(`Đang tải tệp "${fileName}"...`);
    } catch (error) {
      actionError(error);
    }
  };

  const handleReprocess = async (doc: KnowledgeDocument) => {
    try {
      await service.reprocess(doc.id);
      showToast(`Đã đưa "${getDocumentTitle(doc)}" vào hàng chờ xử lý lại.`);
      refresh();
    } catch (error) {
      actionError(error);
    }
  };

  // Bulk Handlers
  const handleBulkChangeCategoryConfirm = async (targetCategoryId: string) => {
    const target = categories.find((c) => c.id === targetCategoryId);
    try {
      const moved = await service.bulkChangeCategory(selectedIds, targetCategoryId);
      showToast(`Đã chuyển ${moved} tài liệu sang danh mục "${target?.name ?? ""}".`);
      setSelectedIds([]);
      refresh();
    } catch (error) {
      actionError(error);
    }
  };

  // Demo only: pipeline actions of the design applied to the sample documents.
  const handleDemoBulkAction = async (action: DemoBulkAction) => {
    const changed = await demoKnowledgeDocumentService.bulkAction(selectedIds, action);
    const done: Record<DemoBulkAction, string> = {
      run: "đưa vào hàng đợi xử lý",
      review: "gửi kiểm duyệt",
      retire: "gỡ khỏi index (giữ file gốc)",
    };
    showToast(`Đã ${done[action]} ${changed} tài liệu (mô phỏng).`);
    setSelectedIds([]);
    refresh();
  };

  const handleBulkDeleteConfirm = async () => {
    try {
      const deleted = await service.bulkRemove(selectedIds);
      setSelectedIds([]);
      showToast(`Đã xóa ${deleted} tài liệu khỏi kho tri thức.`);
      refresh();
    } catch (error) {
      actionError(error);
    }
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

      {KNOWLEDGE_DEMO_MODE && (
        <SampleDataNotice message="Chế độ demo (NEXT_PUBLIC_KNOWLEDGE_DEMO): danh sách là tài liệu mẫu trong trình duyệt, không gọi API; thay đổi mất khi tải lại trang." />
      )}

      <KnowledgeSourcesHeader
        onUploadClick={() => setIsUploadDialogOpen(true)}
        processingCount={stats.processing}
      />

      <KnowledgeStatistics
        stats={stats}
        onShowFailed={() => handleFilterChange({ status: "failed" })}
        onShowStatus={(status) => handleFilterChange({ status })}
      />

      {!KNOWLEDGE_DEMO_MODE && (
        <KnowledgeValidityStrip
          stats={stats}
          active={filters.documentValidity ?? "all"}
          onSelect={(documentValidity) => handleFilterChange({ documentValidity })}
        />
      )}

      <section
        aria-label="Danh sách tài liệu"
        className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs overflow-hidden transition-colors"
      >
        <KnowledgeStatusTabs
          value={filters.status}
          stats={stats}
          onChange={(status) => handleFilterChange({ status })}
        />

        <KnowledgeFilters
          filters={filters}
          categories={categories}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
          isFiltered={isFiltered}
          withSampleFilters={KNOWLEDGE_DEMO_MODE}
        />

        <KnowledgeBulkActionBar
          selectedCount={selectedIds.length}
          onChangeCategory={() => setIsBulkCategoryOpen(true)}
          onDelete={() => setIsBulkDeleteOpen(true)}
          onClear={handleClearSelection}
          canDelete={isAdmin}
          onRunPipeline={KNOWLEDGE_DEMO_MODE ? () => handleDemoBulkAction("run") : undefined}
          onSendReview={KNOWLEDGE_DEMO_MODE ? () => handleDemoBulkAction("review") : undefined}
          onRetire={KNOWLEDGE_DEMO_MODE ? () => handleDemoBulkAction("retire") : undefined}
        />

        <KnowledgeDocumentsTable
          documents={paginatedDocuments}
          selectedIds={selectedIds}
          onSelectAllPage={handleSelectAllPage}
          onSelectRow={handleSelectRow}
          onPreview={handleOpenFile}
          onDownload={handleDownload}
          onEdit={handleOpenEdit}
          onChangeCategory={handleOpenChangeCategory}
          onDelete={handleOpenDelete}
          onReprocess={handleReprocess}
          onResetFilters={handleResetFilters}
          isFiltered={isFiltered}
          canDelete={isAdmin}
          isLoading={isLoading}
          error={loadError}
          onRetry={() => loadDocuments()}
          canExtract={isAdmin && !KNOWLEDGE_DEMO_MODE}
          onExtract={extraction.start}
          extractingId={extraction.busyId}
        />

        <KnowledgePagination
          currentPage={currentPage}
          totalItems={totalItems}
          pageSize={PAGE_SIZE}
          onPageChange={(page) => setCurrentPage(page)}
        />
      </section>

      {/* Dialogs */}
      <DocumentPreviewDialog
        isOpen={previewDoc !== null}
        document={previewDoc}
        loadUrl={loadPreviewUrl}
        onDownload={handleDownload}
        onClose={closePreview}
        errorMessage={previewError}
      />
      <UploadDocumentDialog
        isOpen={isUploadDialogOpen}
        onClose={closeUploadDialog}
        categories={categories}
        onFilesSubmitted={handleFilesSubmitted}
        showToast={showToast}
        withSampleFields={KNOWLEDGE_DEMO_MODE}
        replaceOptions={KNOWLEDGE_DEMO_MODE ? DEMO_REPLACE_OPTIONS : undefined}
      />
      <EditDocumentDialog
        isOpen={isEditDialogOpen}
        document={editingDoc}
        categories={categories}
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
        categories={categories}
        onClose={() => setIsBulkCategoryOpen(false)}
        onConfirm={handleBulkChangeCategoryConfirm}
      />

      {extraction.dialog}

      <BulkDeleteDialog
        isOpen={isBulkDeleteOpen}
        selectedCount={selectedIds.length}
        onClose={() => setIsBulkDeleteOpen(false)}
        onConfirm={handleBulkDeleteConfirm}
      />
    </div>
  );
}
