"use client";

import React from "react";
import { SlidersHorizontal, ChevronDown, Check } from "lucide-react";
import type { LibrarySort as DocumentSortOption } from "@/lib/library";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface DocumentSortDropdownProps {
  value: DocumentSortOption;
  onChange: (value: DocumentSortOption) => void;
  className?: string;
}

const sortOptions: { key: DocumentSortOption; label: string }[] = [
  { key: "newest", label: "Mới nhất" },
  { key: "oldest", label: "Cũ nhất" },
  { key: "title_asc", label: "Tên A–Z" },
  { key: "title_desc", label: "Tên Z–A" },
];

export function DocumentSortDropdown({
  value,
  onChange,
  className = "",
}: DocumentSortDropdownProps) {
  const currentLabel =
    sortOptions.find((opt) => opt.key === value)?.label || "Mới nhất";

  return (
    <div className={`shrink-0 ${className}`}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="inline-flex items-center gap-2 px-3.5 py-2 sm:px-4 sm:py-2 rounded-xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] text-[#07164F] dark:text-white text-xs sm:text-[13px] font-semibold hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] hover:border-[#0866F5]/40 transition-all shadow-2xs focus:outline-none"
            aria-label="Sắp xếp tài liệu"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#0866F5] dark:text-[#3B82F6]" />
            <span>{currentLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-40 p-1.5 bg-white dark:bg-[#0F1E38] border-[#E3ECF8] dark:border-[#1E3250] shadow-lg rounded-xl text-xs sm:text-sm"
        >
          {sortOptions.map((opt) => {
            const isSelected = opt.key === value;

            return (
              <DropdownMenuItem
                key={opt.key}
                onClick={() => onChange(opt.key)}
                className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                  isSelected
                    ? "font-semibold text-[#0866F5] dark:text-[#3B82F6] bg-[#EBF3FE] dark:bg-[#142A4E]"
                    : "text-slate-700 dark:text-slate-200 hover:bg-[#F4F8FD] dark:hover:bg-[#172D4D]"
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-[#0866F5]" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
