"use client";

import React from "react";
import { DocumentCategory } from "@/types/academicDocument";

interface DocumentCategoryFilterProps {
  categories: DocumentCategory[];
  selectedCategory: DocumentCategory;
  onSelectCategory: (category: DocumentCategory) => void;
  className?: string;
}

export function DocumentCategoryFilter({
  categories,
  selectedCategory,
  onSelectCategory,
  className = "",
}: DocumentCategoryFilterProps) {
  return (
    <div
      className={`flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 ${className}`}
    >
      {categories.map((cat) => {
        const isSelected = cat === selectedCategory;

        return (
          <button
            key={cat}
            type="button"
            onClick={() => onSelectCategory(cat)}
            className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all shadow-2xs active:scale-95 cursor-pointer ${
              isSelected
                ? "bg-[#07164F] dark:bg-[#1E3A66] text-white shadow-xs"
                : "bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] text-[#07164F] dark:text-slate-200 hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] hover:border-[#0866F5]/40"
            }`}
          >
            {cat}
          </button>
        );
      })}
    </div>
  );
}
