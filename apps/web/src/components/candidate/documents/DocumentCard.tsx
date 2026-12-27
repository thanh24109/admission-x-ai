"use client";

import React from "react";
import Link from "next/link";
import { FileText, Calendar, Download, ExternalLink, Loader2 } from "lucide-react";
import type { LibraryDocument } from "@/lib/library";
import { FileBadge, ValidityBadge } from "./LibraryBadges";

interface DocumentCardProps {
  document: LibraryDocument;
  opening?: boolean;
  onOpenOriginal: (doc: LibraryDocument) => void;
}

export function DocumentCard({ document, opening = false, onOpenOriginal }: DocumentCardProps) {
  const date = document.issuedOn
    ? `Ban hành: ${document.issuedOn}`
    : document.postedOn
      ? `Đăng: ${document.postedOn}`
      : null;

  return (
    <div className="group relative flex flex-col justify-between h-full p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] hover:border-[#0866F5]/50 dark:hover:border-[#3B82F6]/50 shadow-xs hover:shadow-md transition-all duration-200 text-left">
      <div>
        <div className="flex items-center justify-between gap-2">
          <FileBadge fileType={document.fileType} label={document.fileLabel} />
          <span
            className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] truncate max-w-[200px]"
            title={document.categoryName}
          >
            {document.categoryName}
          </span>
        </div>

        <h3 className="mt-3.5 mb-2 text-sm sm:text-base font-bold leading-snug line-clamp-2">
          {/* The whole card is the link (stretched), the download button sits above it. */}
          <Link
            href={`/candidate/documents/${document.id}`}
            className="text-[#07164F] dark:text-white group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] transition-colors after:absolute after:inset-0 after:rounded-2xl focus:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#0866F5]/40"
            title={document.title}
          >
            {document.title}
          </Link>
        </h3>

        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {document.docTypeLabel && (
            <span className="text-[11px] font-medium text-[#475569] dark:text-[#94A3B8]">
              {document.docTypeLabel}
            </span>
          )}
          {document.issuingNumber && (
            <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
              · {document.issuingNumber}
            </span>
          )}
          {document.validity !== "in_force" && <ValidityBadge validity={document.validity} />}
          {document.cohortText && (
            <span className="text-[11px] font-medium text-[#0866F5] dark:text-[#3B82F6]">
              {document.cohortText}
            </span>
          )}
        </div>

        <p className="text-xs sm:text-[13px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed line-clamp-2 min-h-[38px]">
          {document.summary}
        </p>
      </div>

      <div className="pt-3.5 mt-4 border-t border-[#E3ECF8] dark:border-[#1E3250] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
        <div className="flex items-center gap-3 sm:gap-4 truncate">
          {document.pageCount && (
            <div className="flex items-center gap-1.5 shrink-0">
              <FileText className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span>{document.pageCount} trang</span>
            </div>
          )}
          {date && (
            <div className="flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
              <span className="truncate">{date}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpenOriginal(document)}
          disabled={opening}
          className="relative z-10 p-1 rounded-md text-slate-400 hover:text-[#0866F5] dark:hover:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 ml-2 disabled:opacity-60"
          title={document.viewable ? "Mở tệp gốc" : "Tải tệp gốc"}
          aria-label={document.viewable ? "Mở tệp gốc" : "Tải tệp gốc"}
        >
          {opening ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : document.viewable ? (
            <ExternalLink className="w-4 h-4" />
          ) : (
            <Download className="w-4 h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
