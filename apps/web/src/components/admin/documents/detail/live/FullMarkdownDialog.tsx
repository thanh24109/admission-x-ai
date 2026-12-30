"use client";

import React, { useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Check, Copy, Download, FileText, X } from "lucide-react";
import { MarkdownBlockView } from "@/components/candidate/documents/viewer/DocumentText";
import { contentPages } from "@/lib/library";
import { slugifyVietnamese } from "@/lib/vietnameseText";
import { cn } from "@/lib/utils";

type ViewMode = "read" | "markdown";

interface FullMarkdownDialogProps {
  open: boolean;
  onClose: () => void;
  /** The whole draft of the version, page markers included. */
  markdown: string;
  documentTitle: string;
  /** "Phiên bản v2 · Chọn trang cho Gemini". */
  subtitle?: string;
}

const MODE_BUTTON =
  "inline-flex items-center h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer";
const TOOL_BUTTON =
  "inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors";

function pageAnchor(page: number): string {
  return `toan-van-trang-${page}`;
}

/** The whole extracted text of a document, readable or as Markdown, to copy or download. */
export function FullMarkdownDialog({ open, onClose, markdown, documentTitle, subtitle }: FullMarkdownDialogProps) {
  const [mode, setMode] = useState<ViewMode>("read");
  const [copied, setCopied] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const pages = useMemo(() => contentPages(markdown, documentTitle), [markdown, documentTitle]);
  const pageNumbers = pages.map((page) => page.page).filter((page): page is number => page !== null);
  const charCount = markdown.length.toLocaleString("vi-VN");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${slugifyVietnamese(documentTitle) || "tai-lieu"}.md`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const goTo = (page: number) => {
    if (mode !== "read") setMode("read");
    requestAnimationFrame(() =>
      body.current?.querySelector(`#${pageAnchor(page)}`)?.scrollIntoView({ behavior: "smooth", block: "start" })
    );
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-1/2 z-50 flex h-[92vh] w-[96vw] max-w-[1080px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-[#E3ECF8] bg-white shadow-2xl focus:outline-none dark:border-[#1E3250] dark:bg-[#0A1730]"
          aria-describedby={undefined}
        >
          <div className="flex flex-wrap items-center gap-3 border-b border-[#E3ECF8] px-5 py-3 dark:border-[#1E3250]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0866F5] text-white">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="truncate text-sm font-bold text-[#07164F] dark:text-white sm:text-base">
                Toàn văn · {documentTitle}
              </DialogPrimitive.Title>
              <p className="truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {[subtitle, pageNumbers.length ? `${pageNumbers.length} trang` : null, `${charCount} ký tự`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <DialogPrimitive.Close
              className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3ECF8] px-5 py-2.5 dark:border-[#1E3250]">
            <div role="tablist" aria-label="Kiểu xem" className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-[#071328]">
              {(
                [
                  ["read", "Dạng đọc"],
                  ["markdown", "Markdown"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mode === key}
                  onClick={() => setMode(key)}
                  className={cn(
                    MODE_BUTTON,
                    mode === key
                      ? "bg-white text-[#0866F5] shadow-sm dark:bg-[#0A1730] dark:text-[#3B82F6]"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pageNumbers.length > 1 && (
                <select
                  aria-label="Đi tới trang"
                  defaultValue=""
                  onChange={(event) => {
                    if (event.target.value) goTo(Number(event.target.value));
                    event.target.value = "";
                  }}
                  className="h-8 rounded-lg border border-[#E3ECF8] bg-white px-2 text-xs text-slate-700 dark:border-[#1E3250] dark:bg-[#071328] dark:text-slate-200"
                >
                  <option value="">Đi tới trang…</option>
                  {pageNumbers.map((page) => (
                    <option key={page} value={page}>
                      Trang {page}
                    </option>
                  ))}
                </select>
              )}
              <button type="button" onClick={copy} className={TOOL_BUTTON}>
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Đã sao chép" : "Sao chép"}
              </button>
              <button type="button" onClick={download} className={TOOL_BUTTON}>
                <Download className="h-3.5 w-3.5" />
                Tải .md
              </button>
            </div>
          </div>

          <div ref={body} className="min-h-0 flex-1 overflow-auto bg-slate-50 dark:bg-[#071328]">
            {mode === "markdown" ? (
              <pre className="whitespace-pre-wrap break-words p-5 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                {markdown}
              </pre>
            ) : pages.length === 0 ? (
              <p className="py-16 text-center text-sm text-[#94A3B8]">Chưa có nội dung chữ.</p>
            ) : (
              <article className="mx-auto my-5 max-w-[820px] rounded-2xl border border-[#E3ECF8] bg-white shadow-xs divide-y divide-[#E3ECF8] dark:border-[#1E3250] dark:bg-[#0A1730] dark:divide-[#1E3250]">
                <h1 className="px-6 pt-6 pb-4 text-lg font-bold text-[#07164F] dark:text-white sm:px-10">{documentTitle}</h1>
                {pages.map((page, index) => (
                  <section
                    key={page.page ?? `all-${index}`}
                    id={page.page ? pageAnchor(page.page) : undefined}
                    className="scroll-mt-4 px-6 py-5 sm:px-10"
                  >
                    {page.page !== null && (
                      <span className="mb-2 inline-block rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] text-[#64748B] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                        Trang {page.page}
                      </span>
                    )}
                    <div className="break-words text-[13px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] sm:text-sm">
                      {page.blocks.map((block, blockIndex) => (
                        <MarkdownBlockView key={blockIndex} block={block} />
                      ))}
                    </div>
                  </section>
                ))}
              </article>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
