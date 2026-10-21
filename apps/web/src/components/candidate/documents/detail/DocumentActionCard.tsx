"use client";

import React, { useState } from "react";
import { Download, Link2, AlertTriangle, Check } from "lucide-react";
import { AcademicDocument } from "@/types/academicDocument";
import { ReportIssueDialog } from "./ReportIssueDialog";

interface DocumentActionCardProps {
  document: AcademicDocument;
}

export function DocumentActionCard({ document }: DocumentActionCardProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const [reportOpen, setReportOpen] = useState<boolean>(false);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);

  const isPdf = document.fileType === "pdf";
  const downloadUrl = document.downloadUrl || document.fileUrl || "/asset/sample-academic-document.pdf";

  const handleDownload = () => {
    if (downloadUrl) {
      const link = window.document.createElement("a");
      link.href = downloadUrl;
      link.download = `${document.slug || document.id}.${document.fileType}`;
      window.document.body.appendChild(link);
      link.click();
      window.document.body.removeChild(link);
      setDownloadToast("Đang tải tệp về máy tính...");
      setTimeout(() => setDownloadToast(null), 3000);
    } else {
      setDownloadToast("Tài liệu hiện chưa có tệp đính kèm để tải về.");
      setTimeout(() => setDownloadToast(null), 3000);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <div className="p-5 rounded-2xl bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-xs space-y-4">
        {/* Top Info: Icon + Title + Format/Pages/Size */}
        <div className="flex items-start gap-3.5">
          {/* File Badge */}
          {isPdf ? (
            <div className="flex items-center justify-center w-11 h-12 rounded-xl bg-[#EF4444] text-white font-black text-xs tracking-wider uppercase shrink-0 shadow-sm">
              PDF
            </div>
          ) : (
            <div className="flex items-center justify-center w-11 h-12 rounded-xl bg-[#0866F5] text-white font-black text-xs tracking-wider uppercase shrink-0 shadow-sm">
              DOCX
            </div>
          )}

          {/* Title & Metadata */}
          <div className="min-w-0 flex-1">
            <h2 className="text-sm sm:text-base font-bold text-[#07164F] dark:text-white leading-snug line-clamp-2">
              {document.title}
            </h2>
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 flex items-center flex-wrap gap-1.5 font-medium">
              <span className="uppercase font-semibold text-[#07164F] dark:text-[#E2E8F0]">
                {document.fileType.toUpperCase()}
              </span>
              {document.pageCount && <span>• {document.pageCount} trang</span>}
              {document.fileSize && <span>• {document.fileSize}</span>}
            </div>
          </div>
        </div>

        {/* Primary Action Button: Tải về tài liệu */}
        <div className="relative">
          <button
            type="button"
            onClick={handleDownload}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Tải về tài liệu</span>
          </button>

          {downloadToast && (
            <div className="absolute -bottom-8 left-0 right-0 z-20 py-1 px-2.5 bg-[#07164F] text-white text-[11px] rounded-lg text-center animate-in fade-in duration-150 shadow-md">
              {downloadToast}
            </div>
          )}
        </div>

        {/* Secondary Action Buttons Row */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          {/* Sao chép liên kết */}
          <button
            type="button"
            onClick={handleCopyLink}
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

          {/* Báo cáo vấn đề */}
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="w-full py-2 px-3 rounded-xl bg-[#FEF2F2] dark:bg-[#3B1219]/60 hover:bg-[#FEE2E2] dark:hover:bg-[#3B1219] border border-[#FCA5A5]/40 dark:border-[#7F1D1D]/40 text-[#DC2626] dark:text-[#F87171] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Báo cáo vấn đề</span>
          </button>
        </div>
      </div>

      {/* Report Issue Modal */}
      <ReportIssueDialog
        document={document}
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </>
  );
}
