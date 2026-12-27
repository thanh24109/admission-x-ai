"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AlertCircle, Download, ExternalLink, FileText, Loader2, Quote, X } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { findQuoteRanges, type LibraryDetail, type PageText } from "@/lib/library";
import { createLibraryService } from "@/services/libraryService";
import { cn } from "@/lib/utils";

/** One quoted passage of an answer, from the document shown. */
export interface DocumentEvidence {
  number?: number;
  quote?: string;
  excerpt?: string;
  pages?: number[];
  label?: string;
}

export interface DocumentPreviewTarget {
  documentId: string;
  /** Page to open at (PDF); defaults to the first page of the first evidence. */
  page?: number;
  title?: string;
  fileType?: string;
  evidence?: DocumentEvidence[];
  /** Index in `evidence` selected first. */
  selected?: number;
}

const VIEWABLE = new Set(["pdf", "jpg", "jpeg", "png"]);

function Highlighted({
  text,
  ranges,
  activeRef,
}: {
  text: string;
  ranges: [number, number][];
  activeRef?: React.Ref<HTMLElement>;
}) {
  if (!ranges.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let last = 0;
  ranges.forEach(([start, end], index) => {
    if (start > last) out.push(text.slice(last, start));
    out.push(
      <mark
        key={index}
        ref={index === 0 ? activeRef : undefined}
        className="rounded-sm bg-amber-200/80 px-0.5 text-[#07164F] dark:bg-amber-500/40 dark:text-white"
      >
        {text.slice(start, end)}
      </mark>,
    );
    last = end;
  });
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

function firstPage(evidence?: DocumentEvidence): number | undefined {
  return evidence?.pages?.find((page) => page > 0);
}

/**
 * The original file of a document in a dialog (PDF at the cited page, images as they are) next
 * to the evidence an answer quoted from it: each quote highlighted in its passage and, when the
 * text of the document is available, in the text of its page. Highlights are shown on the text
 * the system read, not drawn on the file itself (scans and images have no text layer).
 */
export function DocumentPreviewDialog({
  target,
  onClose,
}: {
  target: DocumentPreviewTarget | null;
  onClose: () => void;
}) {
  const { authFetch } = useAuth();
  const service = useMemo(() => createLibraryService(authFetch), [authFetch]);
  const [detail, setDetail] = useState<LibraryDetail | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [selected, setSelected] = useState(0);
  const [page, setPage] = useState<number | undefined>(undefined);
  const markRef = useRef<HTMLElement | null>(null);

  const evidence = useMemo(() => target?.evidence ?? [], [target]);
  const documentId = target?.documentId;

  useEffect(() => {
    if (!target) return;
    const index = Math.min(Math.max(target.selected ?? 0, 0), Math.max(evidence.length - 1, 0));
    setSelected(index);
    setPage(target.page ?? firstPage(evidence[index]));
  }, [target, evidence]);

  useEffect(() => {
    if (!documentId) return;
    let active = true;
    setDetail(null);
    setUrl(null);
    setFileError(null);
    setLoadingText(true);
    service
      .fileUrl(documentId)
      .then((link) => active && setUrl(link.split("#")[0]))
      .catch((err) => active && setFileError(err instanceof Error ? err.message : String(err)));
    // Text and metadata: missing for documents outside the library (the file still opens).
    service
      .get(documentId)
      .then((value) => active && setDetail(value))
      .catch(() => undefined)
      .finally(() => active && setLoadingText(false));
    return () => {
      active = false;
    };
  }, [service, documentId]);

  const current = evidence[selected];
  const fileType = (detail?.fileType ?? target?.fileType ?? "").toLowerCase();
  const title = detail?.title ?? target?.title ?? "Tài liệu";
  const isPdf = fileType === "pdf";
  const viewable = VIEWABLE.has(fileType);
  const fileLabel = fileType ? fileType.toUpperCase() : "TỆP";

  // Text of the pages of the selected evidence (all pages when the document has no page marks).
  const shownTexts: PageText[] = useMemo(() => {
    if (!detail) return [];
    const pages = current?.pages?.length ? current.pages : page ? [page] : [];
    const matched = detail.texts.filter((entry) => entry.page === null || pages.includes(entry.page));
    return matched.length ? matched : detail.texts.filter((entry) => entry.page === null);
  }, [detail, current, page]);

  const textRanges = useMemo(
    () => shownTexts.map((entry) => findQuoteRanges(entry.text, current?.quote)),
    [shownTexts, current],
  );
  const foundInText = textRanges.some((ranges) => ranges.length > 0);

  useEffect(() => {
    if (!foundInText) return;
    const timer = window.setTimeout(() => markRef.current?.scrollIntoView({ block: "center" }), 80);
    return () => window.clearTimeout(timer);
  }, [foundInText, selected, shownTexts]);

  const selectEvidence = (index: number) => {
    setSelected(index);
    const next = firstPage(evidence[index]);
    if (next) setPage(next);
  };

  const pdfSrc = url ? `${url}#page=${page ?? 1}` : null;
  let firstMarkAssigned = false;

  return (
    <DialogPrimitive.Root open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-1/2 z-50 flex h-[92vh] w-[96vw] max-w-[1320px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-[#E3ECF8] bg-white shadow-2xl focus:outline-none dark:border-[#1E3250] dark:bg-[#0A1730]"
          aria-describedby={undefined}
        >
          <div className="flex items-center gap-3 border-b border-[#E3ECF8] px-5 py-3 dark:border-[#1E3250]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0866F5] text-[10px] font-bold text-white">
              {fileLabel}
            </span>
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="truncate text-sm font-bold text-[#07164F] dark:text-white sm:text-base">
                {title}
              </DialogPrimitive.Title>
              <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {[detail?.issuingNumber, detail?.categoryName, isPdf && page ? `Trang ${page}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {url && (
              <a
                href={isPdf ? (pdfSrc ?? url) : url}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-lg border border-[#E3ECF8] px-3 py-1.5 text-xs font-semibold text-[#0866F5] hover:bg-[#EBF3FE] dark:border-[#1E3250] dark:text-[#3B82F6] sm:inline-flex"
              >
                {viewable ? <ExternalLink className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                {viewable ? "Mở tab mới" : `Tải tệp ${fileLabel}`}
              </a>
            )}
            <DialogPrimitive.Close
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px]">
            {/* Original file */}
            <div className="flex min-h-[45vh] items-center justify-center bg-[#525659] lg:min-h-0">
              {fileError ? (
                <div className="px-6 text-center text-slate-100">
                  <AlertCircle className="mx-auto mb-2 h-8 w-8 text-amber-300" />
                  <p className="text-sm font-semibold">Không tải được tệp gốc</p>
                  <p className="mt-1 text-xs text-slate-300">{fileError}</p>
                </div>
              ) : !url ? (
                <Loader2 className="h-7 w-7 animate-spin text-slate-200" aria-label="Đang tải tệp" />
              ) : isPdf ? (
                <iframe
                  key={pdfSrc ?? url}
                  src={pdfSrc ?? url}
                  className="h-full w-full border-0 bg-white"
                  title={title}
                />
              ) : viewable ? (
                <div className="flex h-full w-full items-start justify-center overflow-auto p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
                  <img src={url} alt={title} className="h-auto max-w-full bg-white shadow-lg" />
                </div>
              ) : (
                <div className="px-6 text-center text-slate-100">
                  <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300" />
                  <p className="text-sm font-semibold">Trình duyệt không hiển thị được tệp {fileLabel}</p>
                  <p className="mt-1 text-xs text-slate-300">Xem nội dung bên cạnh hoặc tải tệp gốc về máy.</p>
                  <a
                    href={url}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold hover:bg-white/25"
                  >
                    <Download className="h-4 w-4" />
                    Tải tệp {fileLabel}
                  </a>
                </div>
              )}
            </div>

            {/* Evidence and text */}
            <aside className="flex min-h-0 flex-col border-t border-[#E3ECF8] dark:border-[#1E3250] lg:border-l lg:border-t-0">
              {evidence.length > 0 && (
                <div className="max-h-[42%] shrink-0 space-y-2 overflow-y-auto border-b border-[#E3ECF8] p-4 dark:border-[#1E3250]">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                    <Quote className="h-3.5 w-3.5" />
                    Bằng chứng trích dẫn ({evidence.length})
                  </h3>
                  {evidence.map((item, index) => {
                    const active = index === selected;
                    const pages = item.pages?.length
                      ? `Trang ${item.pages.length > 1 ? `${item.pages[0]}–${item.pages[item.pages.length - 1]}` : item.pages[0]}`
                      : null;
                    return (
                      <button
                        key={index}
                        type="button"
                        onClick={() => selectEvidence(index)}
                        className={cn(
                          "w-full rounded-xl border p-3 text-left transition-colors",
                          active
                            ? "border-[#0866F5] bg-[#F5F9FF] dark:border-[#3B82F6] dark:bg-[#0E1B33]"
                            : "border-[#E3ECF8] hover:border-[#0866F5]/40 dark:border-[#1E3250]",
                        )}
                      >
                        <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold text-[#0866F5] dark:text-[#3B82F6]">
                          {item.number !== undefined && (
                            <span className="rounded bg-[#EBF3FE] px-1.5 dark:bg-[#122A4E]">[{item.number}]</span>
                          )}
                          {pages && <span>{pages}</span>}
                          {item.label && (
                            <span className="truncate font-medium text-[#64748B] dark:text-[#94A3B8]">{item.label}</span>
                          )}
                        </div>
                        <p className={cn("text-xs leading-relaxed text-[#07164F] dark:text-slate-100", !active && "line-clamp-2")}>
                          {item.quote ? `“${item.quote}”` : item.excerpt}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">
                  {shownTexts.length && shownTexts[0].page !== null
                    ? `Nội dung văn bản · trang ${shownTexts.map((entry) => entry.page).join(", ")}`
                    : "Nội dung văn bản"}
                </h3>
                {loadingText ? (
                  <div className="space-y-2" aria-busy="true">
                    {[0, 1, 2, 3].map((row) => (
                      <div key={row} className="h-3 animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                    ))}
                  </div>
                ) : shownTexts.length > 0 ? (
                  <>
                    {current?.quote && !foundInText && (
                      <p className="mb-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-[#64748B] dark:bg-slate-800/60 dark:text-[#94A3B8]">
                        Không định vị được câu trích trên trang này; câu trích được tô trong đoạn nguồn bên dưới.
                      </p>
                    )}
                    {shownTexts.map((entry, index) => {
                      const ranges = textRanges[index];
                      const assignRef = ranges.length > 0 && !firstMarkAssigned;
                      if (assignRef) firstMarkAssigned = true;
                      return (
                        <div
                          key={entry.page ?? `all-${index}`}
                          className="mb-3 whitespace-pre-line break-words text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]"
                        >
                          {shownTexts.length > 1 && entry.page !== null && (
                            <span className="mb-1 block font-mono text-[11px] text-[#94A3B8]">Trang {entry.page}</span>
                          )}
                          <Highlighted
                            text={entry.text}
                            ranges={ranges}
                            activeRef={assignRef ? (node) => void (markRef.current = node) : undefined}
                          />
                        </div>
                      );
                    })}
                  </>
                ) : null}

                {current?.excerpt && (!shownTexts.length || !foundInText) && (
                  <div className="mt-2 rounded-r-xl border-y border-r border-l-4 border-[#E3ECF8] border-l-[#0866F5] bg-[#F5F8FD] p-3 dark:border-[#1E3250] dark:bg-[#0E1B33]">
                    <p className="mb-1 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">Đoạn nguồn</p>
                    <div className="whitespace-pre-line text-xs leading-relaxed text-[#07164F] dark:text-slate-100">
                      <Highlighted text={current.excerpt} ranges={findQuoteRanges(current.excerpt, current.quote)} />
                    </div>
                  </div>
                )}

                {!loadingText && !shownTexts.length && !current?.excerpt && (
                  <p className="text-xs text-[#94A3B8]">Chưa có nội dung chữ của tài liệu này.</p>
                )}
              </div>
            </aside>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
