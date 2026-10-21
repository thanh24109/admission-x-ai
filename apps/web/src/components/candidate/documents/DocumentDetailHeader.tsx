"use client";

import React from "react";
import { AcademicDocument } from "@/types/academicDocument";

interface DocumentDetailHeaderProps {
  document: AcademicDocument;
}

export function DocumentDetailHeader({ document }: DocumentDetailHeaderProps) {
  const badgeLabel = document.categoryTag || document.category;

  return (
    <div className="space-y-2 pt-1 pb-1">
      {/* Title & Badge Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#07164F] dark:text-white leading-tight tracking-tight">
          {document.title}
        </h1>

        {/* Category Badge aligned right */}
        <span className="self-start sm:self-auto shrink-0 px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] border border-[#BFDBFE]/40 dark:border-[#1E3A8A]/40 whitespace-nowrap">
          {badgeLabel}
        </span>
      </div>

      {/* Description */}
      <p className="text-sm sm:text-[15px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-4xl">
        {document.description}
      </p>
    </div>
  );
}
