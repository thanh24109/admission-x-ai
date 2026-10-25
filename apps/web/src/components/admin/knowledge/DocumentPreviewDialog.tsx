"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, Download, ExternalLink, Loader2, AlertCircle, FileWarning, Eye } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { formatFileSize, getDocumentTitle } from "@/data/knowledgeDocumentsMock";

/** How each file type is shown: natively by the browser, rendered here, or not at all. */
type PreviewKind = "pdf" | "image" | "docx" | "unsupported";

function previewKind(doc: KnowledgeDocument): PreviewKind {
  switch (doc.fileType) {
    case "pdf":
      return "pdf";
    case "jpg":
    case "png":
      return "image";
    case "docx":
      return "docx";
    default:
      return "unsupported"; // doc, pptx, xlsx: no in-browser renderer
  }
}

const SAFE_LINK = /^(https?:|mailto:|#)/i;

interface DocumentPreviewDialogProps {
  isOpen: boolean;
  document: KnowledgeDocument | null;
  /** Short-lived signed URL for viewing the file inline. */
  loadUrl: (doc: KnowledgeDocument) => Promise<string>;
  onDownload: (doc: KnowledgeDocument) => void;
  onClose: () => void;
  /** Turns a failure into the message shown in the dialog. */
  errorMessage: (error: unknown) => string;
}

export function DocumentPreviewDialog({
  isOpen,
  document,
  loadUrl,
  onDownload,
  onClose,
  errorMessage,
}: DocumentPreviewDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const docxContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Fetch the signed URL, and for DOCX render the file into the dialog. A newer document (or
  // closing the dialog) cancels the work in progress.
  useEffect(() => {
    if (!isOpen || !document) return;
    let cancelled = false;
    const kind = previewKind(document);
    setUrl(null);
    setError(null);
    if (kind === "unsupported") {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);

    (async () => {
      try {
        const signedUrl = await loadUrl(document);
        if (cancelled) return;
        setUrl(signedUrl);
        if (kind !== "docx") return; // the browser shows PDF and images itself

        const response = await fetch(signedUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        const { renderAsync } = await import("docx-preview");
        const container = docxContainer.current;
        if (cancelled || !container) return;
        container.replaceChildren();
        await renderAsync(blob, container, container, {
          className: "docx",
          inWrapper: true,
          breakPages: true,
          ignoreLastRenderedPageBreak: true,
          renderComments: false,
          renderChanges: false,
        });
        // Links come from the file: keep web/mail links only and open them outside the app.
        container.querySelectorAll("a[href]").forEach((anchor) => {
          const href = anchor.getAttribute("href") ?? "";
          if (!SAFE_LINK.test(href.trim())) {
            anchor.removeAttribute("href");
          } else if (!href.startsWith("#")) {
            anchor.setAttribute("target", "_blank");
            anchor.setAttribute("rel", "noopener noreferrer");
          }
        });
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error && err.message.startsWith("HTTP")
              ? "Không đọc được tệp từ kho lưu trữ. Vui lòng thử lại."
              : errorMessage(err)
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, document, loadUrl, errorMessage]);

  if (!isOpen || !document || !mounted) return null;

  const kind = previewKind(document);
  const title = getDocumentTitle(document);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-5xl h-[92vh] flex flex-col bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl overflow-hidden text-left">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#0866F5] dark:text-blue-400 shrink-0">
              <Eye className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="preview-dialog-title"
                className="text-sm sm:text-base font-bold text-[#07164F] dark:text-white truncate"
                title={title}
              >
                {title}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                {document.filename} • {document.fileType?.toUpperCase()} •{" "}
                {formatFileSize(document.fileSizeBytes)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {url && kind !== "docx" && (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở trong tab mới</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onDownload(document)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tải về</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="relative flex-1 min-h-0 bg-slate-100 dark:bg-[#071328]">
          {isLoading && (
            <div
              role="status"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 text-sm text-[#64748B] dark:text-[#94A3B8] bg-slate-100/80 dark:bg-[#071328]/80"
            >
              <Loader2 className="w-6 h-6 animate-spin text-[#0866F5]" />
              <span>Đang tải tài liệu...</span>
            </div>
          )}

          {error ? (
            <div role="alert" className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
              <AlertCircle className="w-8 h-8 text-rose-500" />
              <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
              <button
                type="button"
                onClick={() => onDownload(document)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải tệp về máy</span>
              </button>
            </div>
          ) : kind === "unsupported" ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
              <FileWarning className="w-10 h-10 text-amber-500" />
              <p className="text-sm font-semibold text-[#07164F] dark:text-white">
                Chưa hỗ trợ xem trực tiếp tệp {document.fileType?.toUpperCase()}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm">
                Có thể xem trực tiếp PDF, DOCX và ảnh JPG, PNG. Hãy tải tệp về để mở bằng ứng dụng
                phù hợp.
              </p>
              <button
                type="button"
                onClick={() => onDownload(document)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải tệp về máy</span>
              </button>
            </div>
          ) : kind === "pdf" ? (
            url && <iframe src={url} title={title} className="w-full h-full border-0 bg-white" />
          ) : kind === "image" ? (
            url && (
              <div className="h-full overflow-auto flex items-center justify-center p-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL */}
                <img src={url} alt={title} className="max-w-full max-h-full object-contain shadow-md" />
              </div>
            )
          ) : (
            <div ref={docxContainer} className="docx-preview h-full overflow-auto" />
          )}
        </div>
      </div>
    </div>,
    window.document.body
  );
}
