"use client";

import React, { useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, RotateCcw } from "lucide-react";
import {
  DOC_TYPE_LABELS,
  filterLibrary,
  libraryCategories,
  type LibraryDocument,
  type LibrarySort,
} from "@/lib/library";
import { DocumentLibraryHeader } from "./DocumentLibraryHeader";
import { DocumentSearchBar } from "./DocumentSearchBar";
import { DocumentCategoryFilter, type FilterChip } from "./DocumentCategoryFilter";
import { DocumentSortDropdown } from "./DocumentSortDropdown";
import { DocumentGrid } from "./DocumentGrid";
import { DocumentPagination } from "./DocumentPagination";
import { DocumentEmptyState } from "./DocumentEmptyState";
import { useLibraryService, useOpenOriginal } from "./useLibrary";

const PAGE_SIZE = 9;
const ALL = "all";

function LibrarySkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 xl:gap-6" aria-busy="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="h-[210px] rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] p-5 animate-pulse"
        >
          <div className="flex justify-between">
            <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-700" />
            <div className="w-28 h-6 rounded-full bg-slate-100 dark:bg-slate-800" />
          </div>
          <div className="mt-4 h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="mt-2 h-4 w-3/5 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="mt-4 h-3 w-full rounded bg-slate-100 dark:bg-slate-800" />
          <div className="mt-2 h-3 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

function DocumentLibraryContent() {
  const searchParams = useSearchParams();
  const service = useLibraryService();
  const original = useOpenOriginal();

  const [documents, setDocuments] = useState<LibraryDocument[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") ?? "");
  const [docType, setDocType] = useState(searchParams.get("type") ?? ALL);
  const [categoryId, setCategoryId] = useState(searchParams.get("category") ?? ALL);
  const [sortBy, setSortBy] = useState<LibrarySort>("newest");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoadError(null);
    service
      .list()
      .then((items) => active && setDocuments(items))
      .catch((err) => active && setLoadError(err instanceof Error ? err.message : String(err)));
    return () => {
      active = false;
    };
  }, [service, reloadKey]);

  // Links like ?search=… or ?category=<id> from other pages.
  useEffect(() => {
    const search = searchParams.get("search");
    const category = searchParams.get("category");
    const type = searchParams.get("type");
    if (search !== null) setSearchQuery(search);
    if (category !== null) setCategoryId(category);
    if (type !== null) setDocType(type);
  }, [searchParams]);

  const all = useMemo(() => documents ?? [], [documents]);
  const categories = useMemo(() => libraryCategories(all), [all]);

  const typeChips: FilterChip[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const doc of all) {
      const key = Object.keys(DOC_TYPE_LABELS).find((k) => DOC_TYPE_LABELS[k] === doc.docTypeLabel);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [
      { key: ALL, label: "Tất cả", count: all.length },
      ...Object.entries(DOC_TYPE_LABELS)
        .filter(([key]) => counts.has(key))
        .map(([key, label]) => ({ key, label, count: counts.get(key) })),
    ];
  }, [all]);

  const filtered = useMemo(
    () =>
      filterLibrary(all, {
        query: searchQuery,
        categoryId: categoryId === ALL ? null : categoryId,
        docType: docType === ALL ? null : docType,
        sort: sortBy,
      }),
    [all, searchQuery, categoryId, docType, sortBy],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(currentPage, totalPages);
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const resetFilters = () => {
    setSearchQuery("");
    setDocType(ALL);
    setCategoryId(ALL);
    setSortBy("newest");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <DocumentLibraryHeader total={documents?.length} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="w-full lg:w-72 xl:w-80 shrink-0">
            <DocumentSearchBar
              value={searchQuery}
              onChange={(query) => {
                setSearchQuery(query);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <DocumentCategoryFilter
              chips={typeChips}
              selected={docType}
              onSelect={(key) => {
                setDocType(key);
                setCurrentPage(1);
              }}
            />
          </div>
          <div className="flex items-center gap-2 self-end lg:self-auto">
            <label className="sr-only" htmlFor="library-category">
              Danh mục
            </label>
            <select
              id="library-category"
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setCurrentPage(1);
              }}
              className="max-w-[240px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] text-[#07164F] dark:text-white text-xs sm:text-[13px] font-semibold shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#0866F5]/20"
            >
              <option value={ALL}>Mọi danh mục</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name} ({category.count})
                </option>
              ))}
            </select>
            <DocumentSortDropdown value={sortBy} onChange={setSortBy} />
          </div>
        </div>
      </div>

      {original.error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-sm text-red-700 dark:text-red-300"
        >
          <span>{original.error}</span>
          <button type="button" onClick={original.clearError} className="text-xs font-semibold underline">
            Đóng
          </button>
        </div>
      )}

      {loadError ? (
        <div className="flex flex-col items-center justify-center p-10 text-center rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250]">
          <AlertCircle className="w-8 h-8 text-red-500 mb-3" />
          <p className="text-sm font-semibold text-[#07164F] dark:text-white">Không tải được thư viện tài liệu</p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">{loadError}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-sm font-semibold"
          >
            <RotateCcw className="w-4 h-4" />
            Thử lại
          </button>
        </div>
      ) : documents === null ? (
        <LibrarySkeleton />
      ) : visible.length > 0 ? (
        <DocumentGrid
          documents={visible}
          openingId={original.opening}
          onOpenOriginal={(doc) => original.open(doc.id)}
        />
      ) : (
        <DocumentEmptyState searchQuery={searchQuery} onResetFilters={resetFilters} />
      )}

      {documents !== null && filtered.length > 0 && (
        <DocumentPagination
          totalItems={filtered.length}
          currentPage={page}
          pageSize={PAGE_SIZE}
          onPageChange={setCurrentPage}
        />
      )}
    </div>
  );
}

export function DocumentLibraryPage() {
  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <DocumentLibraryContent />
    </Suspense>
  );
}
