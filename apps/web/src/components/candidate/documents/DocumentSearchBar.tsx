"use client";

import React from "react";
import { Search, X } from "lucide-react";

interface DocumentSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DocumentSearchBar({
  value,
  onChange,
  placeholder = "Tìm theo tiêu đề, mô tả, từ khóa...",
  className = "",
}: DocumentSearchBarProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-[#94A3B8]">
        <Search className="w-4 h-4" />
      </div>

      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm bg-[#F4F8FD] dark:bg-[#12223C] border border-[#E3ECF8] dark:border-[#1E3250] rounded-xl text-[#07164F] dark:text-white placeholder-[#94A3B8] focus:outline-none focus:border-[#0866F5] focus:bg-white dark:focus:bg-[#0E1E38] focus:ring-2 focus:ring-[#0866F5]/15 transition-all shadow-2xs"
      />

      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          title="Xóa tìm kiếm"
          aria-label="Xóa tìm kiếm"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
