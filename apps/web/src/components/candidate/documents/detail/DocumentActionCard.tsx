"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, Link2, AlertTriangle, Check, Loader2 } from "lucide-react";
import type { LibraryDetail } from "@/lib/library";
import { FileBadge } from "../LibraryBadges";

interface DocumentActionCardProps {
  document: LibraryDetail;
  opening: boolean;
  error: string | null;
  onOpenOriginal: () => void;
}

export function DocumentActionCard({ document, opening, error, onOpenOriginal }: DocumentActionCardProps) {
  const [copied, setCopied] = useState(false);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // A problem with a document goes to Phòng Đào tạo as a support request (hoc_vu.khac).
  const reportHref = `/candidate/support/new?${new URLSearchParams({
    type: "hoc_vu.khac",
    subject: `Góp ý tài liệu: ${document.title}`.slice(0, 200),
    body: `Tài liệu: ${document.title}${document.issuingNumber ? ` (${document.issuingNumber})` : ""}\nVấn đề: `,
  }).toString()}`;

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4">
      <div className="flex items-start gap-3.5">
        <FileBadge fileType={document.fileType} label={document.fileLabel} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base font-bold text-[#07164F] dark:text-white leading-snug line-clamp-2">
            {document.title}
          </h2>
          <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 flex items-center flex-wrap gap-1.5 font-medium">
            <span className="font-semibold text-[#07164F] dark:text-[#E2E8F0]">{document.fileLabel}</span>
            {document.pageCount && <span>• {document.pageCount} trang</span>}
            {document.sizeText && <span>• {document.sizeText}</span>}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenOriginal}
        disabled={opening}
        className="w-full py-2.5 px-4 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-xs transition-colors disabled:opacity-70"
      >
        {opening ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : document.viewable ? (
          <ExternalLink className="w-4 h-4" />
        ) : (
          <Download className="w-4 h-4" />
        )}
        <span>{document.viewable ? "Mở tệp gốc" : "Tải về tài liệu"}</span>
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={copyLink}
          className="w-full py-2 px-3 rounded-xl border border-[#CBD5E1] dark:border-[#1E3250] hover:bg-[#F8FAFC] dark:hover:bg-[#122A4E] text-[#07164F] dark:text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Đã chép!</span>
            </>
          ) : (
            <>
              <Link2 className="w-3.5 h-3.5 text-[#64748B]" />
              <span>Sao chép liên kết</span>
            </>
          )}
        </button>
        <Link
          href={reportHref}
          className="w-full py-2 px-3 rounded-xl bg-[#FEF2F2] dark:bg-[#3B1219]/60 hover:bg-[#FEE2E2] dark:hover:bg-[#3B1219] border border-[#FCA5A5]/40 dark:border-[#7F1D1D]/40 text-[#DC2626] dark:text-[#F87171] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Báo cáo vấn đề</span>
        </Link>
      </div>
    </div>
  );
}
