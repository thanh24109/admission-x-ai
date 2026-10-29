"use client";

import React, { useState } from "react";
import { ArrowRight, Check, Copy, Download, PencilRuler } from "lucide-react";
import { DocumentPipelineDetails, ExtractedPage, PageSource } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "./detailStyles";
import { PipelineUnavailable } from "./PipelineUnavailable";
import { DocumentReviewView } from "./DocumentReviewView";

interface DocumentExtractedTabProps {
  pipeline: DocumentPipelineDetails | null;
  documentTitle: string;
  /** Opens the chunk tab, on the first chunk of a page when one is given. */
  onOpenChunks: (chunkId?: string) => void;
}

const SOURCE_META: Record<PageSource, { label: string; tile: string; dot: string; aria: string }> = {
  text: { label: "Text layer", tile: "bg-emerald-200 dark:bg-emerald-900/70", dot: "bg-emerald-300", aria: "" },
  ocr: { label: "OCR", tile: "bg-amber-200 dark:bg-amber-900/70", dot: "bg-amber-300", aria: ", OCR" },
  table: { label: "Có bảng", tile: "bg-blue-200 dark:bg-blue-900/70", dot: "bg-blue-300", aria: ", có bảng" },
};

function downloadText(fileName: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = fileName;
  window.document.body.appendChild(link);
  link.click();
  window.document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function DocumentExtractedTab({ pipeline, documentTitle, onOpenChunks }: DocumentExtractedTabProps) {
  const firstWithText = pipeline?.pages.find((page) => page.cleanText)?.page ?? 1;
  const [selectedPage, setSelectedPage] = useState(firstWithText);
  const [showRaw, setShowRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!pipeline) {
    return <PipelineUnavailable title="Chưa có nội dung trích xuất" />;
  }
  if (pipeline.active?.kind === "needs_review") {
    return <DocumentReviewView state={pipeline.active} />;
  }
  if (pipeline.pages.length === 0) {
    return (
      <PipelineUnavailable
        title="Chưa có nội dung trích xuất"
        description="Nội dung từng trang có sau bước trích xuất/OCR của lần chạy hiện tại."
      />
    );
  }

  const pages = pipeline.pages;
  const page: ExtractedPage = pages.find((item) => item.page === selectedPage) ?? pages[0];
  const text = showRaw ? page.rawText : page.cleanText;
  const counts = (Object.keys(SOURCE_META) as PageSource[]).map((source) => ({
    source,
    count: pages.filter((item) => item.source === source).length,
  }));

  const handleCopy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownloadAll = () => {
    const body = pages
      .filter((item) => item.cleanText)
      .map((item) => `--- Trang ${item.page} ---\n${item.cleanText}`)
      .join("\n\n");
    downloadText(`${documentTitle}.txt`, body);
  };

  return (
    <div className="space-y-6">
      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className={DETAIL_CARD_TITLE}>Chất lượng từng trang</h2>
          {counts.map(({ source, count }) => (
            <span key={source} className="inline-flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <span aria-hidden="true" className={cn("w-2.5 h-2.5 rounded-sm", SOURCE_META[source].dot)} />
              {SOURCE_META[source].label} · {count}
            </span>
          ))}
        </div>
        <div role="group" aria-label="Chọn trang" className="grid grid-cols-[repeat(auto-fill,minmax(36px,1fr))] gap-1.5">
          {pages.map((item) => {
            const isSelected = item.page === page.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => {
                  setSelectedPage(item.page);
                  setShowRaw(false);
                }}
                aria-pressed={isSelected}
                aria-label={`Trang ${item.page}${SOURCE_META[item.source].aria}`}
                className={cn(
                  "h-9 rounded-lg font-mono text-xs text-[#07164F] dark:text-white transition-shadow cursor-pointer",
                  SOURCE_META[item.source].tile,
                  isSelected ? "font-bold ring-2 ring-[#07164F] dark:ring-white" : "font-medium hover:ring-1 hover:ring-slate-400"
                )}
              >
                {item.page}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-6 items-start">
        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <div className="space-y-0.5">
            <h2 className={DETAIL_CARD_TITLE}>Cấu trúc nhận diện</h2>
            <p className={DETAIL_MUTED}>Dùng làm ranh giới chunk</p>
          </div>
          <ul className="space-y-1">
            {pipeline.outline.map((entry) => (
              <li
                key={entry.label}
                className={cn(
                  "flex items-baseline justify-between gap-2 text-xs",
                  entry.level === 0
                    ? "pt-1.5 font-semibold text-[#07164F] dark:text-white"
                    : "pl-4 text-[#64748B] dark:text-[#94A3B8] border-l border-slate-200 dark:border-slate-700 ml-1"
                )}
              >
                <span>{entry.label}</span>
                {entry.pages && <span className="shrink-0 font-normal text-[11px] text-[#94A3B8]">{entry.pages}</span>}
              </li>
            ))}
          </ul>
          <button type="button" disabled title="Cần API pipeline" className={`${DETAIL_SECONDARY_BUTTON} w-full`}>
            <PencilRuler className="w-3.5 h-3.5" />
            Sửa cấu trúc nhận diện sai
          </button>
        </section>

        <section className={`${DETAIL_CARD} overflow-hidden min-w-0`}>
          <div className="flex flex-wrap items-center gap-3 p-4 sm:px-5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
            <div className="min-w-0 flex-1">
              <h2 className={DETAIL_CARD_TITLE}>
                Trang {page.page} / {pages.length}
              </h2>
              <p className={DETAIL_MUTED}>{page.note}</p>
            </div>
            <div role="tablist" aria-label="Phiên bản văn bản" className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {[
                { raw: false, label: "Đã làm sạch" },
                { raw: true, label: "Văn bản gốc" },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  role="tab"
                  aria-selected={showRaw === option.raw}
                  onClick={() => setShowRaw(option.raw)}
                  className={cn(
                    "h-8 px-3 rounded-lg text-xs transition-colors cursor-pointer",
                    showRaw === option.raw
                      ? "bg-white dark:bg-[#0A1730] font-bold text-[#07164F] dark:text-white shadow-xs"
                      : "font-medium text-[#64748B] dark:text-[#94A3B8]"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={handleCopy} disabled={!text} className={DETAIL_SECONDARY_BUTTON}>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Đã chép" : "Sao chép"}
            </button>
            <button type="button" onClick={handleDownloadAll} className={DETAIL_SECONDARY_BUTTON}>
              <Download className="w-3.5 h-3.5" />
              Tải .txt toàn bộ
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-3">
            {showRaw && text && (
              <p className="px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-700 dark:text-amber-300">
                Văn bản gốc còn header/footer và dòng bị ngắt — bước Làm sạch sẽ loại bỏ và ghép lại.
              </p>
            )}
            {text ? (
              <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 dark:bg-[#071328]/60 p-4 font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-200">
                {text}
              </pre>
            ) : (
              <p className="py-12 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                Dữ liệu minh họa chỉ có nội dung của trang {firstWithText}.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50/70 dark:bg-[#071328]/40 text-xs">
            <span className="text-[#64748B] dark:text-[#94A3B8]">
              {page.chunkIds.length > 0
                ? `Ánh xạ: trang ${page.page} → ${page.chunkIds.map((id) => `chunk #${id}`).join(", ")}`
                : `Trang ${page.page} chưa có chunk trong dữ liệu minh họa`}
            </span>
            <button
              type="button"
              onClick={() => onOpenChunks(page.chunkIds[0])}
              className="inline-flex items-center gap-1 font-semibold text-[#0866F5] dark:text-blue-400 hover:underline cursor-pointer"
            >
              {page.chunkIds.length > 0 ? "Xem chunk của trang này" : "Xem chunk của tài liệu"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
