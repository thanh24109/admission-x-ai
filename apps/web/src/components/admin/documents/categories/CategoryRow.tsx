"use client";

import React from "react";
import { Pencil, Trash2 } from "lucide-react";
import { DocumentCategory } from "@/types/documentCategory";

interface CategoryRowProps {
  category: DocumentCategory;
  onEdit: (category: DocumentCategory) => void;
  onDelete: (category: DocumentCategory) => void;
}

export function CategoryRow({ category, onEdit, onDelete }: CategoryRowProps) {
  return (
    <tr className="hover:bg-[#F9FBFE] dark:hover:bg-[#0E2042]/50 transition-colors group">
      {/* 1. DANH MỤC */}
      <td className="py-4 px-6 align-middle">
        <div className="min-w-0 max-w-md xl:max-w-xl">
          <h3 className="font-bold text-[#07164F] dark:text-white text-sm sm:text-[15px] leading-snug group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] transition-colors">
            {category.name}
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed line-clamp-1 mt-0.5">
            {category.description}
          </p>
        </div>
      </td>

      {/* 2. MÃ (SLUG) */}
      <td className="py-4 px-6 align-middle">
        <span
          title={category.slug}
          className="inline-block max-w-[220px] truncate align-middle whitespace-nowrap px-2.5 py-1 rounded-md text-xs font-mono font-medium bg-[#F1F5F9] dark:bg-[#122A4E] text-[#475569] dark:text-[#94A3B8] border border-[#E2E8F0] dark:border-[#1E3A8A]/30"
        >
          {category.slug}
        </span>
      </td>

      {/* 3. SỐ TÀI LIỆU */}
      <td className="py-4 px-6 align-middle text-center">
        <span className="inline-block font-bold text-[#07164F] dark:text-white text-sm">
          {category.documentCount}
        </span>
      </td>

      {/* 4. THAO TÁC */}
      <td className="py-4 px-6 align-middle text-right">
        <div className="flex items-center justify-end gap-2">
          {/* Sửa Button */}
          <button
            type="button"
            onClick={() => onEdit(category)}
            title="Chỉnh sửa danh mục"
            aria-label={`Chỉnh sửa danh mục ${category.name}`}
            className="p-2 rounded-lg bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] hover:bg-[#D8E8FD] dark:hover:bg-[#1A3A68] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30"
          >
            <Pencil className="w-4 h-4" />
          </button>

          {/* Xóa Button */}
          <button
            type="button"
            onClick={() => onDelete(category)}
            title="Xóa danh mục"
            aria-label={`Xóa danh mục ${category.name}`}
            className="p-2 rounded-lg bg-[#FEF2F2] dark:bg-[#3B1219] text-[#EF4444] dark:text-[#F87171] hover:bg-[#FEE2E2] dark:hover:bg-[#521822] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#EF4444]/30"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}
