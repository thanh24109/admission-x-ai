"use client";

import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

interface CategoriesHeaderProps {
  onOpenCreate: () => void;
}

export function CategoriesHeader({ onOpenCreate }: CategoriesHeaderProps) {
  return (
    <div className="space-y-4">
      {/* 1. Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
        <Link
          href="/admin"
          className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors"
        >
          Trang chủ
        </Link>
        <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
        <Link
          href="/admin/documents"
          className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors"
        >
          Quản lý nội dung
        </Link>
        <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
        <span
          aria-current="page"
          className="font-medium text-[#07164F] dark:text-[#F1F6FF]"
        >
          Danh mục tài liệu
        </span>
      </nav>

      {/* 2. Page Header Row: Title, Description & Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#07164F] dark:text-white tracking-tight leading-tight">
            Danh mục tài liệu
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
            Nhóm tài liệu theo chủ đề để sinh viên tra cứu nhanh và đặt câu hỏi đúng ngữ cảnh.
          </p>
        </div>

        {/* Primary Action: + Thêm danh mục */}
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-sm font-medium shadow-xs transition-colors shrink-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0866F5]/40"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm danh mục</span>
        </button>
      </div>
    </div>
  );
}
