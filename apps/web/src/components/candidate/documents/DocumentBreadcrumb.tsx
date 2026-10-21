"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";

interface DocumentBreadcrumbProps {
  document: AcademicDocument;
}

export function DocumentBreadcrumb({ document }: DocumentBreadcrumbProps) {
  const categoryName = document.category;

  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center flex-wrap gap-1.5 sm:gap-2 text-xs sm:text-[13px] text-[#64748B] dark:text-[#94A3B8]"
    >
      {/* Return to Library Link */}
      <Link
        href="/candidate/documents"
        className="inline-flex items-center gap-1.5 font-medium text-[#0866F5] dark:text-[#3B82F6] hover:underline transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Về Thư viện tài liệu</span>
      </Link>

      <span className="text-[#CBD5E1] dark:text-[#475569] select-none">/</span>

      {/* Category Link */}
      <Link
        href={`/candidate/documents?category=${encodeURIComponent(categoryName)}`}
        className="font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0866F5] dark:hover:text-[#3B82F6] hover:underline transition-colors truncate max-w-[160px] sm:max-w-none"
      >
        {categoryName}
      </Link>

      <span className="text-[#CBD5E1] dark:text-[#475569] select-none">/</span>

      {/* Current Document Title (Non-clickable) */}
      <span
        aria-current="page"
        className="text-[#10203D] dark:text-[#E2E8F0] font-medium truncate max-w-[200px] sm:max-w-[340px] md:max-w-[480px]"
        title={document.title}
      >
        {document.title}
      </span>
    </nav>
  );
}
