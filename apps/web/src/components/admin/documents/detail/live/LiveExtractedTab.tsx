"use client";

import React, { useEffect, useMemo, useState } from "react";
import { BookOpenText, Eye, FileText, Loader2, ScanLine, Sparkles } from "lucide-react";
import {
  EXTRACTION_MODE_TEXT,
  INFO_PAGE_CODES,
  PAGE_KIND_LABELS,
  PAGE_METHOD_LABELS,
  PipelineExtraction,
  PipelinePage,
  formatPageRanges,
  pagesForGemini,
  warningLabel,
} from "@/lib/ingestion";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import { PipelineUnavailable } from "../PipelineUnavailable";
import { BADGE, PAGE_STATUS_META, TONE } from "./liveMeta";
import { FullMarkdownDialog } from "./FullMarkdownDialog";

interface LiveExtractedTabProps {
  extraction: PipelineExtraction | null | undefined;
  error: string | null;
  /** Opens the original file (the preview dialog cannot jump to a page). */
  onOpenOriginal: () => void;
  /** Title of the document, shown and used as the file name in "Xem toàn văn". */
  documentTitle?: string;
  /** A Gemini job is queued or running for the document. */
  geminiRunning?: boolean;
  /** The Gemini job waits before trying again (HH:MM) and why, e.g. every model over quota. */
  geminiRetryAt?: string | null;
  geminiNote?: string | null;
  /** ADMIN only: send the waiting or failed pages to Gemini again. */
  onSendToGemini?: () => void;
  sendingToGemini?: boolean;
}

type PageFilter = "all" | "extracted" | "needs_vlm" | "warnings";

const FILTERS: { key: PageFilter; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "extracted", label: "Đã trích xuất" },
  { key: "needs_vlm", label: "Chờ Gemini / lỗi" },
  { key: "warnings", label: "Có cảnh báo" },
];

function pageWarnings(page: PipelinePage): string[] {
  return page.warnings.filter((code) => code !== "needs_vlm" && !INFO_PAGE_CODES.has(code));
}

/** How the page was read (imported EPU pages): shown as plain notes, not as warnings. */
function pageNotes(page: PipelinePage): string[] {
  return page.warnings.filter((code) => INFO_PAGE_CODES.has(code) && code !== "transcribed_from_image");
}

const CONFIDENCE_TONE = (value: number) => (value >= 90 ? TONE.success : value >= 75 ? TONE.info : TONE.warning);

function matches(page: PipelinePage, filter: PageFilter): boolean {
  if (filter === "all") return true;
  if (filter === "warnings") return pageWarnings(page).length > 0;
  if (filter === "needs_vlm") return page.status === "needs_vlm" || page.status === "failed";
  return page.status === filter;
}

function PagePlaceholder({ page }: { page: PipelinePage }) {
  const text =
    page.status === "needs_vlm"
      ? page.warnings.includes("unreadable_text_layer")
        ? "Lớp chữ của trang bị lỗi mã hóa nên không được dùng. Trang chờ Gemini đọc lại từ ảnh."
        : `Trang ${page.kind === "image" ? "ảnh" : "scan"} không có lớp chữ. Trang chờ Gemini đọc.`
      : page.status === "failed"
        ? "Gemini không đọc được trang này (kết quả sai cấu trúc hoặc bị từ chối). ADMIN có thể gửi lại cho Gemini."
        : page.warnings.includes("page_dropped")
          ? "Trang không có nội dung dùng được (hình, chữ ký) nên bị bỏ khi chép lại từ ảnh."
          : page.warnings.includes("removed_when_cleaning")
            ? "Trang bị bỏ khi làm sạch: bìa, mục lục, đầu trang lặp lại hoặc không còn nội dung sau khi lọc."
            : page.warnings.includes("vlm_no_text")
          ? "Gemini không thấy chữ nào trên trang này."
          : page.warnings.includes("vlm_not_selected")
            ? "Trang chỉ Gemini đọc được nhưng không được chọn gửi Gemini khi trích xuất."
            : page.status === "skipped"
              ? "Trang trống, không có nội dung để trích xuất."
              : "Trang chưa có nội dung.";
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 py-16 px-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
      <FileText className="w-6 h-6 text-slate-300 dark:text-slate-600" />
      <p className="max-w-sm text-xs text-[#64748B] dark:text-[#94A3B8]">{text}</p>
    </div>
  );
}

/** Pages of the current version with their provenance, and the draft Markdown of each page. */
export function LiveExtractedTab({
  extraction,
  error,
  onOpenOriginal,
  documentTitle = "Tài liệu",
  geminiRunning = false,
  geminiRetryAt = null,
  geminiNote = null,
  onSendToGemini,
  sendingToGemini = false,
}: LiveExtractedTabProps) {
  const [filter, setFilter] = useState<PageFilter>("all");
  const [selected, setSelected] = useState<number | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [showFull, setShowFull] = useState(false);
  const pages = useMemo(() => extraction?.pages ?? [], [extraction]);
  const visible = pages.filter((page) => matches(page, filter));

  useEffect(() => {
    if (selected === null && pages.length > 0) setSelected(pages[0].pageNo);
  }, [pages, selected]);

  if (error && extraction === undefined) {
    return <PipelineUnavailable title="Không tải được nội dung trích xuất" description={error} />;
  }
  if (extraction === undefined) {
    return <p className={`${DETAIL_MUTED} py-10 text-center`}>Đang tải nội dung trích xuất...</p>;
  }
  if (extraction === null) {
    return (
      <PipelineUnavailable
        title="Chưa có nội dung trích xuất"
        description="Tài liệu chưa được trích xuất. ADMIN bấm Trích xuất để tạo Markdown nháp."
      />
    );
  }
  if (pages.length === 0) {
    return (
      <PipelineUnavailable
        title="Bản trích xuất đang được tạo"
        description={`Phiên bản v${extraction.version.versionNo} đang chờ worker; trang tự cập nhật khi xong.`}
      />
    );
  }

  const page = pages.find((item) => item.pageNo === selected) ?? pages[0];
  const imported = extraction.version.provenance !== null;
  const original = showOriginal && page.originalText ? page.originalText : null;
  const counts = {
    extracted: pages.filter((item) => item.status === "extracted").length,
    needs_vlm: pages.filter((item) => item.status === "needs_vlm").length,
    failed: pages.filter((item) => item.status === "failed").length,
  };
  const forGemini = pagesForGemini(extraction);

  return (
    <div className="space-y-4">
      {(geminiRunning || forGemini.length > 0) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-violet-200 dark:border-violet-800/50 bg-violet-50 dark:bg-violet-950/30"
        >
          <p className="flex items-center gap-2 text-xs text-violet-800 dark:text-violet-200">
            {geminiRunning ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden />
            ) : (
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden />
            )}
            {geminiRunning && geminiRetryAt
              ? `Gemini tạm dừng${geminiNote ? `: ${geminiNote}` : ""} Tự thử lại lúc ${geminiRetryAt}; các trang đã đọc vẫn được giữ.`
              : geminiRunning
              ? "Đang xử lý: Gemini đọc lần lượt các trang, nội dung cập nhật sau mỗi trang. Xem tiến độ ở tab Xử lý & nhật ký."
              : `Trang ${formatPageRanges(forGemini)} chưa được Gemini đọc${counts.failed > 0 ? " hoặc bị lỗi" : ""}.`}
          </p>
          {!geminiRunning && onSendToGemini && (
            <button
              type="button"
              onClick={onSendToGemini}
              disabled={sendingToGemini}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              {sendingToGemini ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden /> : <Sparkles className="w-3.5 h-3.5" aria-hidden />}
              Gửi Gemini đọc {forGemini.length} trang
            </button>
          )}
        </div>
      )}
      <div className={`${DETAIL_CARD} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <p className="text-xs text-slate-700 dark:text-slate-300">
          Phiên bản <strong>v{extraction.version.versionNo}</strong>
          {extraction.version.mode ? ` · ${EXTRACTION_MODE_TEXT[extraction.version.mode].label}` : ""}
          {imported ? " · Kho văn bản EPU" : ""} ·{" "}
          {pages.length} trang ·{" "}
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{counts.extracted} đã trích xuất</span>
          {counts.needs_vlm > 0 && (
            <>
              {" · "}
              <span className="text-violet-600 dark:text-violet-300 font-semibold">{counts.needs_vlm} chờ Gemini</span>
            </>
          )}
          {counts.failed > 0 && (
            <>
              {" · "}
              <span className="text-rose-600 dark:text-rose-400 font-semibold">{counts.failed} Gemini lỗi</span>
            </>
          )}
        </p>
        <div role="tablist" aria-label="Lọc trang" className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                filter === item.key
                  ? "bg-[#0866F5] text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-4 items-start">
        <section className={`${DETAIL_CARD} p-2 max-h-[640px] overflow-y-auto`} aria-label="Danh sách trang">
          {visible.length === 0 ? (
            <p className={`${DETAIL_MUTED} p-4 text-center`}>Không có trang nào khớp bộ lọc.</p>
          ) : (
            <ul className="space-y-1">
              {visible.map((item) => {
                const status = PAGE_STATUS_META[item.status];
                const warnings = pageWarnings(item);
                const active = item.pageNo === page.pageNo;
                return (
                  <li key={item.pageNo}>
                    <button
                      type="button"
                      onClick={() => setSelected(item.pageNo)}
                      aria-current={active}
                      className={cn(
                        "w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer",
                        active
                          ? "bg-blue-50 dark:bg-blue-950/40 ring-1 ring-blue-200 dark:ring-blue-800/60"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#07164F] dark:text-white">Trang {item.pageNo}</span>
                        <span className={cn(BADGE, status.tone)}>{status.label}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {PAGE_KIND_LABELS[item.kind]}
                        {item.method !== "none" ? ` · ${PAGE_METHOD_LABELS[item.method]}` : ""}
                        {item.charCount > 0 ? ` · ${item.charCount.toLocaleString("vi-VN")} ký tự` : ""}
                        {item.confidence !== null ? ` · tin cậy ${item.confidence}%` : ""}
                      </p>
                      {item.warnings.includes("ocr_corrected") && (
                        <p className="mt-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">Đã sửa lỗi OCR</p>
                      )}
                      {warnings.length > 0 && (
                        <p className="mt-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          {warnings.map(warningLabel).join(" · ")}
                        </p>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={`${DETAIL_CARD} p-5 space-y-4 min-w-0`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className={DETAIL_CARD_TITLE}>
                Trang {page.pageNo} · {original ? "Chữ OCR gốc (chưa sửa)" : imported ? "Nội dung sau xử lý" : "Markdown nháp"}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                <span className={cn(BADGE, PAGE_STATUS_META[page.status].tone)}>{PAGE_STATUS_META[page.status].label}</span>
                <span className={cn(BADGE, TONE.neutral)}>{PAGE_KIND_LABELS[page.kind]}</span>
                {page.method !== "none" && (
                  <span className={cn(BADGE, TONE.info)}>
                    {PAGE_METHOD_LABELS[page.method]}
                    {page.model ? ` · ${page.model}` : ""}
                  </span>
                )}
                {page.confidence !== null && (
                  <span className={cn(BADGE, CONFIDENCE_TONE(page.confidence))}>Độ tin cậy OCR {page.confidence}%</span>
                )}
                {pageNotes(page).map((code) => (
                  <span key={code} className={cn(BADGE, TONE.neutral)}>
                    {warningLabel(code)}
                  </span>
                ))}
                {pageWarnings(page).map((code) => (
                  <span key={code} className={cn(BADGE, TONE.warning)}>
                    {warningLabel(code)}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {page.originalText && (
                <button
                  type="button"
                  onClick={() => setShowOriginal((value) => !value)}
                  aria-pressed={showOriginal}
                  className={DETAIL_SECONDARY_BUTTON}
                >
                  <ScanLine className="w-3.5 h-3.5" />
                  {showOriginal ? "Xem nội dung sau xử lý" : "Xem chữ OCR gốc"}
                </button>
              )}
              {extraction.markdown?.trim() && (
                <button
                  type="button"
                  onClick={() => setShowFull(true)}
                  className={DETAIL_SECONDARY_BUTTON}
                  title="Xem toàn bộ văn bản đã trích xuất (dạng đọc hoặc Markdown)"
                >
                  <BookOpenText className="w-3.5 h-3.5" />
                  Xem toàn văn
                </button>
              )}
              <button type="button" onClick={onOpenOriginal} className={DETAIL_SECONDARY_BUTTON}>
                <Eye className="w-3.5 h-3.5" />
                Mở file gốc
              </button>
            </div>
          </div>

          {original ? (
            <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/10 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              {original}
            </pre>
          ) : page.markdown ? (
            <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50 dark:bg-[#071328] p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              {page.markdown}
            </pre>
          ) : (
            <PagePlaceholder page={page} />
          )}
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            {imported
              ? original
                ? "Chữ Tesseract đọc ra trước khi sửa lỗi; nội dung sau xử lý là bản đã sửa, làm sạch và dùng để cắt đoạn."
                : "Văn bản kho EPU chỉ xem; nội dung thay đổi khi nhập lại kho."
              : "Chỉnh sửa và duyệt nội dung ở tab Duyệt & đưa vào kho."}
          </p>
        </section>
      </div>
      {extraction.markdown && (
        <FullMarkdownDialog
          open={showFull}
          onClose={() => setShowFull(false)}
          markdown={extraction.markdown}
          documentTitle={documentTitle}
          subtitle={`Phiên bản v${extraction.version.versionNo}${
            extraction.version.mode ? ` · ${EXTRACTION_MODE_TEXT[extraction.version.mode].label}` : ""
          }`}
        />
      )}
    </div>
  );
}
