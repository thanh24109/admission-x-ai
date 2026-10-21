"use client";

import React, { useState, useMemo, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AcademicDocument,
  DocumentCategory,
  DocumentSortOption,
} from "@/types/academicDocument";
import { mockAcademicDocuments } from "@/data/academicDocumentsMock";
import { DocumentLibraryHeader } from "./DocumentLibraryHeader";
import { DocumentSearchBar } from "./DocumentSearchBar";
import { DocumentCategoryFilter } from "./DocumentCategoryFilter";
import { DocumentSortDropdown } from "./DocumentSortDropdown";
import { DocumentGrid } from "./DocumentGrid";
import { DocumentPagination } from "./DocumentPagination";
import { DocumentEmptyState } from "./DocumentEmptyState";
import { DocumentDetailModal } from "./DocumentDetailModal";

const categories: DocumentCategory[] = [
  "Tất cả",
  "Quy chế đào tạo",
  "Học phí & học bổng",
  "Lịch học & thi",
  "Thủ tục hành chính",
  "Biểu mẫu",
  "Khác",
];

const PAGE_SIZE = 9;

function DocumentLibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlCategory = searchParams.get("category");
  const urlSearch = searchParams.get("search");

  const [searchQuery, setSearchQuery] = useState(urlSearch || "");
  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory>(
    (urlCategory as DocumentCategory) || "Tất cả"
  );
  const [sortBy, setSortBy] = useState<DocumentSortOption>("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedDocument, setSelectedDocument] = useState<AcademicDocument | null>(null);

  // Sync state if URL query params change
  useEffect(() => {
    if (urlCategory && categories.includes(urlCategory as DocumentCategory)) {
      setSelectedCategory(urlCategory as DocumentCategory);
    }
    if (urlSearch !== null) {
      setSearchQuery(urlSearch);
    }
  }, [urlCategory, urlSearch]);

  // Filter & Sort logic
  const filteredAndSortedDocuments = useMemo(() => {
    let result = [...mockAcademicDocuments];

    // 1. Filter by category
    if (selectedCategory !== "Tất cả") {
      result = result.filter(
        (doc) =>
          doc.category === selectedCategory || doc.categoryTag === selectedCategory
      );
    }

    // 2. Filter by search query (case-insensitive Vietnamese)
    const trimmedQuery = searchQuery.trim().toLowerCase();
    if (trimmedQuery) {
      result = result.filter((doc) => {
        const titleMatch = doc.title.toLowerCase().includes(trimmedQuery);
        const descMatch = doc.description.toLowerCase().includes(trimmedQuery);
        const categoryMatch = doc.category.toLowerCase().includes(trimmedQuery);
        const keywordsMatch = doc.keywords?.some((k) =>
          k.toLowerCase().includes(trimmedQuery)
        );
        return titleMatch || descMatch || categoryMatch || keywordsMatch;
      });
    }

    // 3. Sort
    result.sort((a, b) => {
      if (sortBy === "title_asc") {
        return a.title.localeCompare(b.title, "vi");
      }
      if (sortBy === "title_desc") {
        return b.title.localeCompare(a.title, "vi");
      }
      if (sortBy === "oldest") {
        const dateA = a.createdAt || a.effectiveDate || "";
        const dateB = b.createdAt || b.effectiveDate || "";
        return dateA.localeCompare(dateB);
      }
      // Default: "newest"
      const dateA = a.createdAt || a.effectiveDate || "";
      const dateB = b.createdAt || b.effectiveDate || "";
      return dateB.localeCompare(dateA);
    });

    return result;
  }, [searchQuery, selectedCategory, sortBy]);

  // Pagination calculation
  const totalItems = filteredAndSortedDocuments.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  const paginatedDocuments = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredAndSortedDocuments.slice(start, start + PAGE_SIZE);
  }, [filteredAndSortedDocuments, currentPage]);

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    setCurrentPage(1);
  };

  const handleCategoryChange = (cat: DocumentCategory) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
  };

  const handleSortChange = (sort: DocumentSortOption) => {
    setSortBy(sort);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("Tất cả");
    setSortBy("newest");
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      {/* 1. Introduction Header Section */}
      <DocumentLibraryHeader />

      {/* 2. Search, Filter & Sort Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        {/* Left: Search input */}
        <div className="w-full lg:w-72 xl:w-80 shrink-0">
          <DocumentSearchBar
            value={searchQuery}
            onChange={handleSearchChange}
          />
        </div>

        {/* Center: Category Chips (Scrollable) */}
        <div className="flex-1 min-w-0">
          <DocumentCategoryFilter
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={handleCategoryChange}
          />
        </div>

        {/* Right: Sort Dropdown */}
        <div className="self-end lg:self-auto">
          <DocumentSortDropdown
            value={sortBy}
            onChange={handleSortChange}
          />
        </div>
      </div>

      {/* 3. Document Card Grid or Empty State */}
      {paginatedDocuments.length > 0 ? (
        <DocumentGrid
          documents={paginatedDocuments}
          onOpenDetail={(doc) => {
            router.push(`/candidate/documents/${doc.slug || doc.id}`);
          }}
        />
      ) : (
        <DocumentEmptyState
          searchQuery={searchQuery}
          onResetFilters={handleResetFilters}
        />
      )}

      {/* 4. Pagination */}
      {totalItems > 0 && (
        <DocumentPagination
          totalItems={totalItems}
          currentPage={currentPage}
          pageSize={PAGE_SIZE}
          onPageChange={(page) => setCurrentPage(page)}
        />
      )}

      {/* Document Detail Preview Modal (Fallback) */}
      <DocumentDetailModal
        document={selectedDocument}
        onClose={() => setSelectedDocument(null)}
      />
    </div>
  );
}

export function DocumentLibraryPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="w-8 h-8 rounded-full border-2 border-[#0866F5] border-t-transparent animate-spin" />
        </div>
      }
    >
      <DocumentLibraryContent />
    </Suspense>
  );
}

