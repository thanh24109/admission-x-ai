"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Calendar, Download, Check } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";

interface DocumentCardProps {
  document: AcademicDocument;
  onOpenDetail?: (doc: AcademicDocument) => void;
}

export function DocumentCard({ document, onOpenDetail }: DocumentCardProps) {
  const router = useRouter();
  const [downloadToast, setDownloadToast] = useState(false);

  const isPdf = document.fileType === "pdf";
  const displayTag = document.categoryTag || document.category;

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (document.downloadUrl) {
      window.open(document.downloadUrl, "_blank");
    } else {
      setDownloadToast(true);
      setTimeout(() => setDownloadToast(false), 2500);
    }
  };

  const handleCardClick = () => {
    if (onOpenDetail) {
      onOpenDetail(document);
    } else {
      router.push(`/candidate/documents/${document.slug || document.id}`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCardClick();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      className="group relative flex flex-col justify-between h-full p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] hover:border-[#0866F5]/50 dark:hover:border-[#3B82F6]/50 shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0866F5]/20 select-none text-left"
    >
      {/* Download notice tooltip */}
      {downloadToast && (
        <div className="absolute top-3 right-3 z-20 px-3 py-1.5 rounded-lg bg-[#07164F] text-white text-[11px] font-medium shadow-lg animate-in fade-in duration-150 flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>Văn bản mẫu đang lưu hành</span>
        </div>
      )}

      {/* Top Part: Icon & Category Tag, Title, Description */}
      <div>
        {/* Row 1: File Badge + Category Tag */}
        <div className="flex items-center justify-between gap-2">
          {/* File Icon Badge */}
          {isPdf ? (
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#EF4444] text-white font-bold text-[10px] tracking-wider uppercase shrink-0 shadow-2xs">
              PDF
            </div>
          ) : (
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#0866F5] text-white font-bold text-[10px] tracking-wider uppercase shrink-0 shadow-2xs">
              DOCX
            </div>
          )}

          {/* Category Tag Badge */}
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] truncate max-w-[180px]">
            {displayTag}
          </span>
        </div>

        {/* Title */}
        <h3
          className="text-sm sm:text-base font-bold text-[#07164F] dark:text-white leading-snug line-clamp-2 mt-3.5 mb-2 group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6] transition-colors"
          title={document.title}
        >
          {document.title}
        </h3>

        {/* Description */}
        <p className="text-xs sm:text-[13px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed line-clamp-2 min-h-[38px]">
          {document.description}
        </p>
      </div>

      {/* Bottom Part: Metadata Divider & Icons */}
      <div className="pt-3.5 mt-4 border-t border-[#E3ECF8] dark:border-[#1E3250] flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
        {/* Left: Page count & Effective date */}
        <div className="flex items-center gap-3 sm:gap-4 truncate">
          {document.pageCount && (
            <div className="flex items-center gap-1.5 shrink-0">
              <FileText className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span>{document.pageCount} trang</span>
            </div>
          )}

          {document.effectiveDate && (
            <div className="flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
              <span className="truncate">Hiệu lực: {document.effectiveDate}</span>
            </div>
          )}
        </div>

        {/* Right: Download Action */}
        <button
          type="button"
          onClick={handleDownload}
          className="p-1 rounded-md text-slate-400 hover:text-[#0866F5] dark:hover:text-[#3B82F6] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 ml-2"
          title="Tải văn bản"
          aria-label="Tải văn bản"
        >
          <Download className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
