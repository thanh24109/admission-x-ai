"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Loader2, ScanText, Sparkles, X } from "lucide-react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { getDocumentTitle } from "@/data/knowledgeDocumentsMock";
import {
  EXTRACTION_MODE_TEXT,
  ExtractionMode,
  ExtractionPreview,
  formatPageRanges,
  needsGemini,
  PAGE_CATEGORY_LABELS,
  PageCategory,
  parsePageRanges,
} from "@/lib/ingestion";
import type { ExtractionChoice } from "@/services/ingestionService";
import { cn } from "@/lib/utils";

interface ExtractDialogProps {
  document: KnowledgeDocument | null;
  /** null while the pre-check is loading. */
  preview: ExtractionPreview | null;
  previewError: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (choice: ExtractionChoice) => void;
}

const DOCUMENT_MODES: ExtractionMode[] = ["auto", "parser_only", "by_page", "vlm"];
// An image has its own mode (Gemini VLM), shown first; the others stay visible but disabled.
const IMAGE_MODES: ExtractionMode[] = ["vlm", "auto", "parser_only", "by_page"];

const CATEGORY_ORDER: { category: PageCategory; tone: string }[] = [
  { category: "text", tone: "text-emerald-600 dark:text-emerald-400" },
  { category: "document", tone: "text-emerald-600 dark:text-emerald-400" },
  { category: "text_with_images", tone: "text-amber-600 dark:text-amber-400" },
  { category: "unreadable", tone: "text-violet-600 dark:text-violet-300" },
  { category: "scan", tone: "text-violet-600 dark:text-violet-300" },
  { category: "image", tone: "text-violet-600 dark:text-violet-300" },
  { category: "empty", tone: "text-slate-500 dark:text-slate-400" },
];

/** Pages that only Gemini can read in a pre-check. */
function vlmOnlyPages(preview: ExtractionPreview): number[] {
  return [
    ...(preview.pagesByCategory.unreadable ?? []),
    ...(preview.pagesByCategory.scan ?? []),
    ...(preview.pagesByCategory.image ?? []),
  ].sort((a, b) => a - b);
}

/**
 * "Trích xuất" of a document: shows the pre-check (what each page is), suggests a mode, and lets
 * the ADMIN pick auto, parser only, or the pages Gemini reads. For documents longer than the
 * page limit, starting here is the confirmation.
 */
export function ExtractDialog({
  document,
  preview,
  previewError,
  isSubmitting,
  onClose,
  onSubmit,
}: ExtractDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [mode, setMode] = useState<ExtractionMode>("auto");
  const [pagesText, setPagesText] = useState("");
  useEffect(() => setMounted(true), []);

  // Start from the suggestion each time a pre-check arrives.
  useEffect(() => {
    if (!preview) return;
    setMode(preview.suggestedMode);
    setPagesText(formatPageRanges(preview.suggestedVlmPages).replace(/–/g, "-"));
  }, [preview]);

  useEffect(() => {
    if (!document) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [document, isSubmitting, onClose]);

  const parsed = useMemo(
    () => (preview && mode === "by_page" ? parsePageRanges(pagesText, preview.pageCount) : null),
    [preview, mode, pagesText]
  );

  if (!document || !mounted) return null;

  const skipped = preview && mode === "parser_only" ? vlmOnlyPages(preview) : [];
  const vlmCount = !preview
    ? 0
    : mode === "vlm"
      ? preview.pageCount
      : mode === "auto"
      ? vlmOnlyPages(preview).length
      : mode === "by_page" && parsed && "pages" in parsed
        ? parsed.pages.length
        : 0;
  const wouldFindNothing = preview !== null && mode === "parser_only" && needsGemini(preview);
  const canSubmit = preview !== null && !isSubmitting && !wouldFindNothing && !(parsed && "error" in parsed);

  const submit = () => {
    if (!preview || !canSubmit) return;
    onSubmit({
      mode,
      vlmPages: parsed && "pages" in parsed ? parsed.pages : undefined,
      confirmLarge: preview.needsConfirmation,
    });
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="extract-dialog-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xl p-6 text-left">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          aria-label="Đóng"
          className="absolute right-4 top-4 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#0866F5] dark:text-blue-300 shrink-0">
            <ScanText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 id="extract-dialog-title" className="text-base font-bold text-[#07164F] dark:text-white">
              Trích xuất tài liệu
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 break-words">
              {getDocumentTitle(document)} · {document.fileType?.toUpperCase()}
              {preview ? ` · ${preview.pageCount} trang` : ""}
            </p>
          </div>
        </div>

        {/* Pre-check */}
        <section className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#071328] border border-slate-200/80 dark:border-slate-800">
          <h3 className="text-xs font-bold text-[#07164F] dark:text-white">Kiểm tra trước</h3>
          {previewError ? (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">{previewError}</p>
          ) : !preview ? (
            <p className="mt-1.5 inline-flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Đang phân loại từng trang...
            </p>
          ) : (
            <>
              <ul className="mt-2 space-y-1">
                {CATEGORY_ORDER.filter(({ category }) => preview.counts[category]).map(({ category, tone }) => {
                  const pages = preview.pagesByCategory[category] ?? [];
                  return (
                    <li key={category} className="flex items-baseline justify-between gap-3 text-xs">
                      <span className={cn("font-semibold", tone)}>
                        {preview.counts[category]} {PAGE_CATEGORY_LABELS[category].toLowerCase()}
                      </span>
                      {preview.pageCount > 1 && (
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] text-right">
                          trang {formatPageRanges(pages)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-[#0866F5] dark:text-blue-300">
                <Sparkles className="w-3.5 h-3.5" />
                Gợi ý: <strong>{EXTRACTION_MODE_TEXT[preview.suggestedMode].label}</strong>
              </p>
            </>
          )}
        </section>

        {/* Modes */}
        <fieldset className="mt-4 space-y-2" disabled={!preview || isSubmitting}>
          <legend className="text-xs font-bold text-[#07164F] dark:text-white mb-2">Kiểu trích xuất</legend>
          {(document.fileType === "jpg" || document.fileType === "png" ? IMAGE_MODES : DOCUMENT_MODES).map((option) => {
            const allowed = !preview || preview.allowedModes.includes(option);
            const checked = mode === option;
            return (
              <label
                key={option}
                className={cn(
                  "flex items-start gap-3 p-3 rounded-xl border transition-colors",
                  !allowed
                    ? "opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800"
                    : checked
                      ? "cursor-pointer border-[#0866F5] bg-blue-50/60 dark:bg-blue-950/30"
                      : "cursor-pointer border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                )}
              >
                <input
                  type="radio"
                  name="extraction-mode"
                  value={option}
                  checked={checked}
                  disabled={!allowed}
                  onChange={() => setMode(option)}
                  className="mt-0.5 accent-[#0866F5]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#07164F] dark:text-white">
                    {EXTRACTION_MODE_TEXT[option].label}
                    {preview?.suggestedMode === option && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-[10px] font-bold text-[#0866F5] dark:text-blue-300">
                        Gợi ý
                      </span>
                    )}
                    {!allowed && (
                      <span className="text-[10px] font-medium text-[#64748B]">
                        · {option === "vlm" ? "chỉ dùng cho ảnh JPG/PNG" : `không dùng được cho ${document.fileType?.toUpperCase()}`}
                      </span>
                    )}
                  </span>
                  <span className="block mt-0.5 text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                    {EXTRACTION_MODE_TEXT[option].description}
                  </span>
                  {option === "by_page" && checked && preview && (
                    <span className="block mt-2 space-y-1">
                      <input
                        type="text"
                        value={pagesText}
                        onChange={(event) => setPagesText(event.target.value)}
                        placeholder="Ví dụ: 3-7, 12"
                        aria-label="Các trang gửi Gemini"
                        aria-invalid={parsed !== null && "error" in parsed}
                        className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#071328] text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5]"
                      />
                      {parsed && "error" in parsed ? (
                        <span className="block text-[11px] font-medium text-rose-600 dark:text-rose-400">{parsed.error}</span>
                      ) : (
                        <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          Điền sẵn các trang chỉ Gemini đọc được và trang có nhiều hình ảnh.
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>

        {/* Consequences of the choice */}
        {preview && (
          <div className="mt-4 space-y-2 text-[11px] leading-relaxed">
            <p className="text-slate-600 dark:text-slate-300">
              {vlmCount > 0
                ? `${vlmCount} trang sẽ được gửi cho Gemini, đọc lần lượt ngay sau bước trích xuất (khoảng 10 giây đến vài phút mỗi trang).`
                : "Không trang nào được gửi cho Gemini."}
            </p>
            {wouldFindNothing ? (
              <p role="alert" className="flex items-start gap-1.5 font-medium text-rose-600 dark:text-rose-400">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                Không trang nào đọc được nếu không dùng Gemini, nên kiểu này sẽ không trích xuất được gì. Hãy chọn{" "}
                {EXTRACTION_MODE_TEXT.auto.label}.
              </p>
            ) : skipped.length > 0 && (
              <p className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                Trang {formatPageRanges(skipped)} chỉ Gemini đọc được; với kiểu này chúng sẽ để trống trong bản nháp.
              </p>
            )}
            {preview.needsConfirmation && (
              <p className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                Tài liệu dài {preview.pageCount} trang, vượt giới hạn {preview.maxPages} trang. Bấm bắt đầu nghĩa là bạn xác nhận trích xuất.
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 mt-5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanText className="w-3.5 h-3.5" />}
            <span>
              {preview?.needsConfirmation ? `Xác nhận trích xuất ${preview.pageCount} trang` : "Bắt đầu trích xuất"}
            </span>
          </button>
        </div>
      </div>
    </div>,
    window.document.body
  );
}
