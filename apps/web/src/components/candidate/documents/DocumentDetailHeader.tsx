"use client";

import React from "react";
import { Info } from "lucide-react";
import type { LibraryDetail } from "@/lib/library";
import { ValidityBadge } from "./LibraryBadges";

export function DocumentDetailHeader({ document }: { document: LibraryDetail }) {
  const showNote = document.validity !== "in_force" && document.validityNote;
  return (
    <div className="space-y-2.5 pt-1 pb-1">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#07164F] dark:text-white leading-tight tracking-tight">
          {document.title}
        </h1>
        <span className="self-start sm:self-auto shrink-0 px-3 py-1 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] border border-[#BFDBFE]/40 dark:border-[#1E3A8A]/40 whitespace-nowrap">
          {document.categoryName}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm text-[#64748B] dark:text-[#94A3B8]">
        <ValidityBadge validity={document.validity} />
        {document.docTypeLabel && <span>{document.docTypeLabel}</span>}
        {document.issuingNumber && <span className="font-mono text-[13px]">· {document.issuingNumber}</span>}
        {document.cohortText && (
          <span className="text-[#0866F5] dark:text-[#3B82F6] font-medium">· {document.cohortText}</span>
        )}
      </div>

      {showNote ? (
        <div className="flex items-start gap-2 max-w-4xl rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-[13px] text-amber-800 dark:text-amber-200">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{document.validityNote}</span>
        </div>
      ) : (
        document.summary && (
          <p className="text-sm sm:text-[15px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed max-w-4xl">
            {document.summary}
          </p>
        )
      )}
    </div>
  );
}
