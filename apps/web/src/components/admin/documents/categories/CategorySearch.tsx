"use client";

import React from "react";
import { Search, X } from "lucide-react";

interface CategorySearchProps {
  value: string;
  onChange: (value: string) => void;
  totalCount: number;
  filteredCount: number;
}

export function CategorySearch({
  value,
  onChange,
  totalCount,
  filteredCount,
}: CategorySearchProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 border-b border-[#E3ECF8] dark:border-[#1E3250]">
      {/* Search Input Box */}
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Tìm kiếm danh mục, mã slug..."
          className="w-full pl-9 pr-9 py-2 rounded-xl text-xs sm:text-sm bg-[#F8FAFC] dark:bg-[#071328] border border-[#CBD5E1] dark:border-[#1E3250] text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5] transition-all"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            title="Xóa tìm kiếm"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white p-0.5 rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Counter Badge */}
      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] font-medium shrink-0">
        Hiển thị <span className="font-bold text-[#07164F] dark:text-white">{filteredCount}</span>
        {filteredCount !== totalCount && ` / ${totalCount}`} danh mục
      </div>
    </div>
  );
}
