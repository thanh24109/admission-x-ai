"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Download, ExternalLink, FileText, Loader2, RotateCcw } from "lucide-react";
import type { LibraryDetail } from "@/lib/library";
import { useLibraryService } from "../useLibrary";
import { DocumentText } from "./DocumentText";

interface DocumentViewerProps {
  document: LibraryDetail;
  /** Page to open a PDF at (from the outline). */
  targetPage: number;
}

/**
 * The original file in the page: PDFs in the browser's viewer at the chosen page, images as
 * they are. Word, PowerPoint and other files cannot be shown by the browser: their text is shown
 * instead, with a button to download the original.
 */
export function DocumentViewer({ document, targetPage }: DocumentViewerProps) {
  const service = useLibraryService();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const isPdf = document.fileType === "pdf";

  useEffect(() => {
    let active = true;
    setUrl(null);
    setError(null);
    // Signed links are short-lived: one is asked for each time the viewer opens.
    service
      .fileUrl(document.id)
      .then((link) => active && setUrl(link.split("#")[0]))
      .catch((err) => active && setError(err instanceof Error ? err.message : String(err)));
    return () => {
      active = false;
    };
  }, [service, document.id, attempt]);

  if (!document.viewable) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-[#F8FAFC] dark:bg-[#071328]">
          <div className="flex items-start gap-3">
            <FileText className="w-5 h-5 text-[#0866F5] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-[13px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Trình duyệt không hiển thị trực tiếp được tệp {document.fileLabel}. Dưới đây là nội dung chữ của
              văn bản; tải tệp gốc để xem đúng định dạng hoặc điền biểu mẫu.
            </p>
          </div>
          {url ? (
            <a
              href={url}
              className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs sm:text-sm font-semibold"
            >
              <Download className="w-4 h-4" />
              Tải tệp {document.fileLabel}
            </a>
          ) : (
            <span className="shrink-0 inline-flex items-center gap-2 px-4 py-2 text-xs text-[#64748B]">
              {error ? error : <Loader2 className="w-4 h-4 animate-spin" />}
            </span>
          )}
        </div>
        <DocumentText document={document} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[650px] sm:h-[720px] lg:h-[780px] rounded-2xl overflow-hidden bg-[#3D4043] border border-[#2D3033] shadow-md">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#2D3033] text-xs text-slate-200">
        <span className="truncate font-medium" title={document.title}>
          {document.title}
          {isPdf && document.pageCount ? ` · ${document.pageCount} trang` : ""}
        </span>
        {url && (
          <a
            href={isPdf ? `${url}#page=${targetPage}` : url}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md hover:bg-white/10 font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Mở tab mới
          </a>
        )}
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center bg-[#525659]">
        {error ? (
          <div className="text-center text-slate-100 px-6">
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-amber-300" />
            <p className="text-sm font-semibold">Không tải được tệp gốc</p>
            <p className="text-xs text-slate-300 mt-1">{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Thử lại
            </button>
          </div>
        ) : !url ? (
          <Loader2 className="w-7 h-7 text-slate-200 animate-spin" aria-label="Đang tải tệp" />
        ) : isPdf ? (
          <iframe
            // A new key per page: changing only the #page hash does not move the built-in viewer.
            key={`${url}-${targetPage}`}
            src={`${url}#page=${targetPage}`}
            className="w-full h-full border-0 bg-white"
            title={document.title}
          />
        ) : (
          <div className="w-full h-full overflow-auto p-4 flex justify-center items-start">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL, not optimisable */}
            <img src={url} alt={document.title} className="max-w-full h-auto bg-white shadow-lg" />
          </div>
        )}
      </div>
    </div>
  );
}
