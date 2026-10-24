"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, FileText, FileSpreadsheet } from "lucide-react";
import { PENDING_DOCUMENTS, StaffPendingDoc } from "@/data/staffMockData";
import { cn } from "@/lib/utils";

const statusStyleMap = {
  amber:
    "bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50",
  emerald:
    "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/50",
  rose:
    "bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-900/50",
  blue:
    "bg-blue-50 text-blue-700 border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-900/50",
};

export function StaffPendingDocsCard() {
  return (
    <div className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Tài liệu chờ duyệt
        </h2>
        <Link
          href="/staff/documents/review"
          className="text-xs font-semibold text-[#0866D9] dark:text-blue-400 hover:underline inline-flex items-center gap-1 group"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Document rows */}
      <div className="space-y-2.5">
        {PENDING_DOCUMENTS.map((doc: StaffPendingDoc) => (
          <Link
            key={doc.id}
            href={`/admin/documents/moderation`}
            className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
          >
            {/* File Icon + Info */}
            <div className="flex items-center gap-3 min-w-0 pr-2">
              <div
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
                  doc.fileType === "pdf"
                    ? "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400 border-rose-200/50 dark:border-rose-900/50"
                    : "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400 border-blue-200/50 dark:border-blue-900/50"
                )}
              >
                {doc.fileType === "pdf" ? (
                  <FileText className="w-4 h-4 stroke-[2]" />
                ) : (
                  <FileSpreadsheet className="w-4 h-4 stroke-[2]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#0866D9] transition-colors">
                  {doc.title}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {doc.updatedAt}
                </div>
              </div>
            </div>

            {/* Status Badge */}
            <span
              className={cn(
                "inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border shrink-0",
                statusStyleMap[doc.statusType]
              )}
            >
              {doc.statusLabel}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
