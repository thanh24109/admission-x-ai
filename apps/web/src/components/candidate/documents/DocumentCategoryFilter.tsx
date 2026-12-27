"use client";

import React from "react";

export interface FilterChip {
  key: string;
  label: string;
  count?: number;
}

interface DocumentCategoryFilterProps {
  chips: FilterChip[];
  selected: string;
  onSelect: (key: string) => void;
  className?: string;
}

/** Horizontal chip row (kind of document). */
export function DocumentCategoryFilter({
  chips,
  selected,
  onSelect,
  className = "",
}: DocumentCategoryFilterProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Loại tài liệu"
      className={`flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5 ${className}`}
    >
      {chips.map((chip) => {
        const isSelected = chip.key === selected;
        return (
          <button
            key={chip.key}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={() => onSelect(chip.key)}
            className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap transition-all shadow-2xs active:scale-95 cursor-pointer ${
              isSelected
                ? "bg-[#07164F] dark:bg-[#1E3A66] text-white shadow-xs"
                : "bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] text-[#07164F] dark:text-slate-200 hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] hover:border-[#0866F5]/40"
            }`}
          >
            {chip.label}
            {chip.count !== undefined && (
              <span className={`ml-1.5 ${isSelected ? "text-white/70" : "text-[#94A3B8]"}`}>
                {chip.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
