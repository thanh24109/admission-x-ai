"use client";

import React from "react";
import Link from "next/link";
import { Upload } from "lucide-react";

interface KnowledgeSourcesHeaderProps {
  onUploadClick: () => void;
}

export function KnowledgeSourcesHeader({ onUploadClick }: KnowledgeSourcesHeaderProps) {
  return (
    <div className="space-y-3">
      {/* 1. Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]"
      >
        <Link
          href="/admin"
          className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors"
        >
          Tổng quan
        </Link>
        <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
        <Link
          href="/admin/documents"
          className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors"
        >
          Kho tri thức RAG
        </Link>
        <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
        <span
          aria-current="page"
          className="font-medium text-[#07164F] dark:text-[#F1F6FF]"
        >
          Nguồn tri thức
        </span>
      </nav>

      {/* 2. Heading, Description & Upload action */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[28px] lg:text-[30px] font-bold text-[#07164F] dark:text-white tracking-tight leading-tight">
            Nguồn tri thức
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
            Quản lý các tài liệu học vụ dùng để xây dựng kho tri thức cho hệ thống RAG.
          </p>
        </div>
        <button
          type="button"
          onClick={onUploadClick}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer self-start sm:self-auto shrink-0"
        >
          <Upload className="w-4 h-4" />
          <span>Tải tài liệu lên</span>
        </button>
      </div>
    </div>
  );
}
