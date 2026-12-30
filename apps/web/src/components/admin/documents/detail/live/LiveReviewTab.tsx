"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eye, Loader2, RotateCcw, Save, Send, Sparkles, X, XCircle } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import {
  DOC_KIND_LABELS,
  VALIDITY_LABELS,
  draftPages,
  infoProblems,
  withSuggestion,
  type DocumentInfoForm,
  type DocumentKind,
  type DocumentRef,
  type DocumentReview,
  type ReviewPreview,
} from "@/lib/review";
import type { ReviewService } from "@/services/reviewService";
import type { DocumentValidityValue } from "@/types/knowledgeDocument";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import { PipelineUnavailable } from "../PipelineUnavailable";
import { BADGE, TONE } from "./liveMeta";

interface LiveReviewTabProps {
  documentId: string;
  service: ReviewService;
  isAdmin: boolean;
  /** pdf, docx, jpg, png: how the original is shown next to the text. */
  fileType: string;
  /** Short-lived signed URL of the original (PDF or picture), null while loading or for DOCX. */
  originalUrl: string | null;
  onOpenOriginal: () => void;
  /** Documents of the knowledge base matching a search (for "văn bản bị thay thế"). */
  searchDocuments: (query: string) => Promise<DocumentRef[]>;
  /** Changes whenever the pipeline moved (jobs, statuses): the review is loaded again. */
  refreshKey: string;
  /** The document state changed (publish, reject, reopen): reload the page data. */
  onChanged: () => void;
  showToast: (text: string, type?: "success" | "warning" | "error") => void;
}

const PRIMARY_BUTTON =
  "inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold bg-[#0866F5] text-white hover:bg-[#0757D1] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors";
const DANGER_BUTTON =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-60 cursor-pointer transition-colors";
const FIELD =
  "w-full h-9 rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#071328] px-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40 disabled:opacity-70";
const LABEL = "block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1";
const PANE = "rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50 dark:bg-[#071328]";
const PANE_HEIGHT = "h-[620px]";
const PREVIEW_DELAY_MS = 700;

const STEP_TEXT: Record<DocumentReview["step"], { label: string; tone: string; note: string }> = {
  waiting: {
    label: "Chưa đến bước duyệt",
    tone: TONE.neutral,
    note: "Bản trích xuất chưa hoàn tất (đang trích xuất hoặc còn trang chờ Gemini).",
  },
  review: {
    label: "Chờ duyệt",
    tone: TONE.warning,
    note: "Đối chiếu chữ với file gốc và sửa chỗ sai. Cột bên phải cho thấy ngay cách chia đoạn; bỏ tick những đoạn không cần (con dấu, chữ ký, mục trống), điền thông tin văn bản rồi bấm Đưa vào kho.",
  },
  indexing: { label: "Đang index", tone: TONE.info, note: "Đang tạo embedding cho các đoạn được giữ." },
  indexed: { label: "Đã đưa vào kho", tone: TONE.success, note: "Các đoạn đã sẵn sàng cho Chat AI học vụ." },
  index_failed: {
    label: "Lỗi index",
    tone: TONE.danger,
    note: "Xem tab Xử lý & nhật ký để biết lý do, sau đó mở lại để duyệt và index lại.",
  },
  rejected: { label: "Đã từ chối", tone: TONE.danger, note: "Bản trích xuất bị từ chối. Bấm Trích xuất lại để tạo phiên bản mới." },
};

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function sameInfo(a: DocumentInfoForm, b: DocumentInfoForm): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The original next to the text: a PDF at a page, or the picture. */
function OriginalPane({ fileType, url, page, pages, onPage }: {
  fileType: string;
  url: string | null;
  page: number;
  pages: number[];
  onPage: (page: number) => void;
}) {
  if (fileType === "docx") {
    return (
      <div className={cn(PANE, PANE_HEIGHT, "flex items-center justify-center p-6 text-center")}>
        <p className={DETAIL_MUTED}>File Word không xem được trong trang. Bấm Mở file gốc để tải về đối chiếu.</p>
      </div>
    );
  }
  if (!url) {
    return <div className={cn(PANE, PANE_HEIGHT, "flex items-center justify-center")}><p className={DETAIL_MUTED}>Đang tải file gốc...</p></div>;
  }
  if (fileType !== "pdf") {
    return (
      <div className={cn(PANE, PANE_HEIGHT, "overflow-auto")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
        <img src={url} alt="Ảnh gốc của tài liệu" className="w-full h-auto" />
      </div>
    );
  }
  const index = pages.indexOf(page);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className={DETAIL_SECONDARY_BUTTON}
          disabled={index <= 0}
          onClick={() => onPage(pages[index - 1])}
          aria-label="Trang trước"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <select
          className={cn(FIELD, "w-auto")}
          value={page}
          onChange={(e) => onPage(Number(e.target.value))}
          aria-label="Trang của file gốc"
        >
          {pages.map((n) => (
            <option key={n} value={n}>
              Trang {n}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={DETAIL_SECONDARY_BUTTON}
          disabled={index < 0 || index >= pages.length - 1}
          onClick={() => onPage(pages[index + 1])}
          aria-label="Trang sau"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
      {/* The key reloads the viewer: browsers ignore a changed #page on the same document. */}
      <iframe key={page} src={`${url}#page=${page}`} title={`File gốc, trang ${page}`} className={cn(PANE, "w-full h-[576px]")} />
    </div>
  );
}

/** Picker of the documents this one replaces (searched in the knowledge base). */
function SupersedesField({ value, onChange, search, disabled, documentId }: {
  value: DocumentRef[];
  onChange: (next: DocumentRef[]) => void;
  search: (query: string) => Promise<DocumentRef[]>;
  disabled: boolean;
  documentId: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DocumentRef[]>([]);
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      search(text)
        .then((found) => !cancelled && setResults(found.filter((d) => d.id !== documentId && !value.some((v) => v.id === d.id))))
        .catch(() => !cancelled && setResults([]));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, search, value, documentId]);

  return (
    <div className="space-y-1.5">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((doc) => (
            <li key={doc.id} className={cn(BADGE, TONE.warning, "max-w-full")}>
              <span className="truncate">{doc.docCode ? `${doc.docCode.toUpperCase()} · ` : ""}{doc.title}</span>
              {!disabled && (
                <button type="button" aria-label={`Bỏ ${doc.title}`} onClick={() => onChange(value.filter((v) => v.id !== doc.id))}>
                  <X className="w-3 h-3" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <div className="relative">
          <input
            className={FIELD}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc số hiệu văn bản cũ..."
            aria-label="Tìm văn bản bị thay thế"
          />
          {results.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] shadow-lg">
              {results.map((doc) => (
                <li key={doc.id}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                    onClick={() => {
                      onChange([...value, doc]);
                      setQuery("");
                    }}
                  >
                    {doc.docCode ? <strong>{doc.docCode.toUpperCase()} · </strong> : null}
                    {doc.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function InfoFields({ info, onChange, disabled, search, documentId }: {
  info: DocumentInfoForm;
  onChange: (next: DocumentInfoForm) => void;
  disabled: boolean;
  search: (query: string) => Promise<DocumentRef[]>;
  documentId: string;
}) {
  const set = <K extends keyof DocumentInfoForm>(key: K, value: DocumentInfoForm[K]) => onChange({ ...info, [key]: value });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <div>
        <label className={LABEL} htmlFor="info-kind">Loại văn bản</label>
        <select id="info-kind" className={FIELD} disabled={disabled} value={info.docType} onChange={(e) => set("docType", e.target.value as DocumentKind | "")}>
          <option value="">Tự nhận dạng</option>
          {(Object.keys(DOC_KIND_LABELS) as DocumentKind[]).map((kind) => (
            <option key={kind} value={kind}>{DOC_KIND_LABELS[kind]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL} htmlFor="info-number">Số hiệu</label>
        <input id="info-number" className={FIELD} disabled={disabled} value={info.issuingNumber} placeholder="1835/QĐ-ĐHĐL" onChange={(e) => set("issuingNumber", e.target.value)} />
      </div>
      <div>
        <label className={LABEL} htmlFor="info-date">Ngày ban hành</label>
        <input id="info-date" type="date" className={FIELD} disabled={disabled} value={info.issuedOn} onChange={(e) => set("issuedOn", e.target.value)} />
      </div>
      <div>
        <label className={LABEL} htmlFor="info-validity">Hiệu lực</label>
        <select id="info-validity" className={FIELD} disabled={disabled} value={info.validity} onChange={(e) => set("validity", e.target.value as DocumentValidityValue)}>
          {(Object.keys(VALIDITY_LABELS) as DocumentValidityValue[]).map((value) => (
            <option key={value} value={value}>{VALIDITY_LABELS[value]}</option>
          ))}
        </select>
      </div>
      <div>
        <label className={LABEL} htmlFor="info-from">Áp dụng từ khóa</label>
        <input id="info-from" className={FIELD} disabled={disabled} value={info.cohortFrom} placeholder="D18 (trống: mọi khóa)" onChange={(e) => set("cohortFrom", e.target.value)} />
      </div>
      <div>
        <label className={LABEL} htmlFor="info-to">Đến khóa</label>
        <input id="info-to" className={FIELD} disabled={disabled} value={info.cohortTo} placeholder="D21 (trống: tới nay)" onChange={(e) => set("cohortTo", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <label className={LABEL} htmlFor="info-note">Ghi chú hiệu lực</label>
        <input id="info-note" className={FIELD} disabled={disabled} value={info.validityNote} placeholder="Ví dụ: áp dụng cho khóa tuyển sinh trước năm 2027" onChange={(e) => set("validityNote", e.target.value)} />
      </div>
      <div className="sm:col-span-2 xl:col-span-4">
        <span className={LABEL}>Văn bản bị thay thế (sẽ chuyển sang Hết hiệu lực, chatbot không dùng nữa)</span>
        <SupersedesField value={info.supersedes} onChange={(next) => set("supersedes", next)} search={search} disabled={disabled} documentId={documentId} />
      </div>
    </div>
  );
}

/** The one-screen review: original, text and chunks side by side, the document's info, publish. */
export function LiveReviewTab({
  documentId,
  service,
  isAdmin,
  fileType,
  originalUrl,
  onOpenOriginal,
  searchDocuments,
  refreshKey,
  onChanged,
  showToast,
}: LiveReviewTabProps) {
  const [review, setReview] = useState<DocumentReview | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [info, setInfo] = useState<DocumentInfoForm | null>(null);
  const [preview, setPreview] = useState<ReviewPreview | null>(null);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  // Bodies of the unticked chunks: positions move when the text changes, bodies do not.
  const [excluded, setExcluded] = useState<Set<string> | null>(null);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [openChunk, setOpenChunk] = useState<number | null>(null);
  const requestId = useRef(0);

  const apply = useCallback((next: DocumentReview) => {
    setReview(next);
    setDraft(next.markdown);
    setInfo(next.info);
    setExcluded(null);
    setPreview(null);
    setPreviewKey(null);
  }, []);

  const load = useCallback(async () => {
    try {
      apply(await service.get(documentId));
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.code === "no_extraction") {
        setReview(null);
        return;
      }
      setError(errorText(err, "Không tải được dữ liệu duyệt."));
    }
  }, [service, documentId, apply]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const editable = Boolean(isAdmin && review?.step === "review");
  const currentKey = info ? JSON.stringify([draft, info.docType, info.issuingNumber, info.validity, info.validityNote]) : null;

  // Preview the chunks a moment after the text or the form changed.
  useEffect(() => {
    if (!editable || !review || !info || !draft.trim() || currentKey === previewKey) return;
    const id = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const next = await service.preview(documentId, review.versionId, draft, info);
        if (id !== requestId.current) return;
        setPreview(next);
        setPreviewKey(currentKey);
        setPreviewError(null);
        setExcluded((prev) => prev ?? new Set(next.chunks.filter((c) => c.excluded).map((c) => c.body)));
      } catch (err) {
        if (id === requestId.current) setPreviewError(errorText(err, "Không xem trước được cách chia đoạn."));
      }
    }, previewKey === null ? 0 : PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [editable, review, info, draft, currentKey, previewKey, service, documentId]);

  const pages = useMemo(() => {
    const found = draftPages(draft);
    return found.length > 0 ? found : [1];
  }, [draft]);

  if (error && review === undefined) return <PipelineUnavailable title="Không tải được dữ liệu duyệt" description={error} />;
  if (review === undefined || (review && !info)) return <p className={`${DETAIL_MUTED} py-10 text-center`}>Đang tải dữ liệu duyệt...</p>;
  if (review === null || !info) {
    return <PipelineUnavailable title="Chưa có bản trích xuất để duyệt" description="ADMIN bấm Trích xuất để tạo bản nháp trước." />;
  }

  const step = STEP_TEXT[review.step];
  const dirtyText = draft !== review.markdown;
  const dirtyInfo = !sameInfo(info, review.info);
  const stale = currentKey !== previewKey;
  const chunks = preview?.chunks ?? [];
  const isExcluded = (body: string) => excluded?.has(body) ?? false;
  const keptCount = chunks.filter((c) => !isExcluded(c.body)).length;
  const problems = infoProblems(info);
  const canReopen = isAdmin && (review.step === "indexed" || review.step === "index_failed");
  const suggested = preview?.suggested;
  const suggestion =
    editable && suggested && !sameInfo(withSuggestion(info, suggested), info) ? withSuggestion(info, suggested) : null;

  const run = async (key: string, action: () => Promise<DocumentReview>, success: string, changed = false) => {
    setBusy(key);
    try {
      apply(await action());
      showToast(success, "success");
      if (changed) onChanged();
    } catch (err) {
      showToast(errorText(err, "Thao tác không thành công."), "error");
      if (err instanceof ApiError && err.code === "version_changed") onChanged();
    } finally {
      setBusy(null);
    }
  };

  const toggle = (body: string) =>
    setExcluded((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(body)) next.delete(body);
      else next.add(body);
      return next;
    });

  return (
    <div className="space-y-4">
      <div className={`${DETAIL_CARD} p-4 flex flex-wrap items-start justify-between gap-3`}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn(BADGE, step.tone)}>{step.label}</span>
            <span className={DETAIL_MUTED}>Phiên bản v{review.versionNo}</span>
            {review.step === "indexed" && <span className={cn(BADGE, TONE.success)}>{review.chunkCount} đoạn</span>}
            {editable && preview && <span className={cn(BADGE, TONE.info)}>Dạng: {preview.structureLabel}</span>}
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 max-w-3xl">{step.note}</p>
          {!isAdmin && review.step === "review" && <p className={DETAIL_MUTED}>Chỉ ADMIN được sửa và duyệt; bạn đang xem ở chế độ chỉ đọc.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onOpenOriginal} className={DETAIL_SECONDARY_BUTTON}>
            <Eye className="w-3.5 h-3.5" />
            Mở file gốc
          </button>
          {canReopen && (
            <button type="button" className={DETAIL_SECONDARY_BUTTON} disabled={busy !== null} onClick={() => setConfirmReopen((v) => !v)}>
              <RotateCcw className="w-3.5 h-3.5" />
              Mở lại để sửa & index lại
            </button>
          )}
        </div>
        {canReopen && confirmReopen && (
          <div role="group" aria-label="Xác nhận mở lại" className="w-full space-y-2 rounded-xl border border-amber-200 dark:border-amber-800/60 p-3">
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {review.step === "indexed"
                ? `${review.chunkCount} đoạn hiện có sẽ bị xóa và tài liệu ngừng được dùng trong Chat AI học vụ cho tới khi bạn duyệt lại.`
                : "Tài liệu chưa được dùng trong Chat AI học vụ và sẽ chỉ được dùng sau khi bạn duyệt lại."}{" "}
              Chữ đã sửa và các đoạn đã bỏ được giữ nguyên.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={PRIMARY_BUTTON}
                disabled={busy !== null}
                onClick={async () => {
                  await run("reopen", () => service.reopenApproved(documentId, review.versionId), "Đã mở lại. Sửa rồi bấm Đưa vào kho.", true);
                  setConfirmReopen(false);
                }}
              >
                {busy === "reopen" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                Xác nhận mở lại
              </button>
              <button type="button" className={DETAIL_SECONDARY_BUTTON} onClick={() => setConfirmReopen(false)}>Hủy</button>
            </div>
          </div>
        )}
      </div>

      {review.step === "review" || review.step === "waiting" || review.step === "rejected" ? (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 items-start">
            <section className={`${DETAIL_CARD} p-3 min-w-0`} aria-label="File gốc">
              <h2 className={`${DETAIL_CARD_TITLE} px-1 pb-2`}>File gốc</h2>
              <OriginalPane fileType={fileType} url={originalUrl} page={page} pages={pages} onPage={setPage} />
            </section>

            <section className={`${DETAIL_CARD} p-3 min-w-0`} aria-label="Chữ đã đọc">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
                <h2 className={DETAIL_CARD_TITLE}>Chữ đã đọc{review.hasSavedEdit ? " (đã sửa)" : ""}</h2>
                <span className={DETAIL_MUTED}>{draft.length.toLocaleString("vi-VN")} ký tự{dirtyText ? " · chưa lưu" : ""}</span>
              </div>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                readOnly={!editable}
                spellCheck={false}
                aria-label="Chữ đã đọc từ file"
                className={cn(PANE, PANE_HEIGHT, "w-full resize-y p-3 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40")}
              />
              <p className={`${DETAIL_MUTED} pt-2`}>
                Giữ nguyên các dòng <code>{"<!-- page: N -->"}</code>. Chương, Điều, đề mục và các bước được nhận ra tự động.
              </p>
            </section>

            <section className={`${DETAIL_CARD} p-3 min-w-0`} aria-label="Các đoạn đưa vào chatbot">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2">
                <h2 className={DETAIL_CARD_TITLE}>Các đoạn đưa vào chatbot</h2>
                {editable && (
                  <span className={DETAIL_MUTED}>
                    {stale ? <Loader2 className="inline w-3 h-3 animate-spin mr-1" /> : null}
                    Giữ {keptCount}/{chunks.length}
                  </span>
                )}
              </div>
              <div className={cn(PANE, PANE_HEIGHT, "overflow-auto p-2 space-y-2")}>
                {!editable && review.sections.length === 0 && (
                  <p className={`${DETAIL_MUTED} p-3`}>Các đoạn hiện ra khi ADMIN duyệt tài liệu.</p>
                )}
                {!editable &&
                  review.sections.map((section) => (
                    <article key={section.id} className={cn("rounded-lg border bg-white dark:bg-[#0A1730] p-2", section.decision === "keep" ? "border-[#E3ECF8] dark:border-[#1E3250]" : "border-dashed opacity-60")}>
                      <p className="text-[11px] font-bold text-[#07164F] dark:text-white">{section.path}</p>
                      <p className="mt-1 whitespace-pre-wrap break-words text-[11px] text-slate-700 dark:text-slate-300 line-clamp-4">{section.content}</p>
                    </article>
                  ))}
                {editable && previewError && <p className="p-3 text-xs text-rose-600 dark:text-rose-400">{previewError}</p>}
                {editable && !preview && !previewError && <p className={`${DETAIL_MUTED} p-3`}>Đang chia đoạn...</p>}
                {editable &&
                  chunks.map((chunk) => {
                    const off = isExcluded(chunk.body);
                    const open = openChunk === chunk.position;
                    return (
                      <article
                        key={`${chunk.position}-${chunk.path}`}
                        className={cn(
                          "rounded-lg border bg-white dark:bg-[#0A1730] p-2 transition-opacity",
                          off ? "border-dashed border-slate-300 dark:border-slate-700 opacity-55" : "border-[#E3ECF8] dark:border-[#1E3250]"
                        )}
                      >
                        <div className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            className="mt-0.5 cursor-pointer"
                            checked={!off}
                            onChange={() => toggle(chunk.body)}
                            aria-label={`Giữ đoạn ${chunk.position + 1}: ${chunk.path}`}
                          />
                          <div className="min-w-0 flex-1">
                            <button type="button" className="text-left text-[11px] font-bold text-[#07164F] dark:text-white hover:underline" onClick={() => setOpenChunk(open ? null : chunk.position)}>
                              {chunk.position + 1}. {chunk.path}
                            </button>
                            <p className={DETAIL_MUTED}>
                              {chunk.pages ? (
                                <button type="button" className="underline decoration-dotted cursor-pointer" onClick={() => chunk.pageFrom && setPage(chunk.pageFrom)}>
                                  {chunk.pages}
                                </button>
                              ) : null}
                              {chunk.pages ? " · " : ""}
                              {chunk.charCount.toLocaleString("vi-VN")} ký tự
                            </p>
                            <p className={cn("mt-1 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-slate-700 dark:text-slate-300", !open && "line-clamp-4")}>
                              {open ? chunk.text : chunk.body}
                            </p>
                          </div>
                        </div>
                      </article>
                    );
                  })}
              </div>
            </section>
          </div>

          <section className={`${DETAIL_CARD} p-4 space-y-3`} aria-label="Thông tin văn bản">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={DETAIL_CARD_TITLE}>Thông tin văn bản</h2>
              {suggestion && (
                <button type="button" className={DETAIL_SECONDARY_BUTTON} onClick={() => setInfo(suggestion)}>
                  <Sparkles className="w-3.5 h-3.5" />
                  Dùng gợi ý từ trang đầu
                  {suggested?.issuingNumber ? `: ${suggested.issuingNumber}` : ""}
                </button>
              )}
            </div>
            <InfoFields info={info} onChange={setInfo} disabled={!editable} search={searchDocuments} documentId={documentId} />
            {editable && problems.length > 0 && (
              <ul className="text-xs text-rose-600 dark:text-rose-400 list-disc pl-5">
                {problems.map((p) => <li key={p}>{p}</li>)}
              </ul>
            )}
            {editable && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  disabled={busy !== null || stale || !preview || keptCount === 0 || problems.length > 0}
                  onClick={() =>
                    run(
                      "publish",
                      () =>
                        service.publish(
                          documentId,
                          review.versionId,
                          draft,
                          chunks.filter((c) => isExcluded(c.body)).map((c) => c.position),
                          info
                        ),
                      "Đã đưa vào kho. Đang index các đoạn.",
                      true
                    )
                  }
                >
                  {busy === "publish" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  Đưa vào kho ({keptCount} đoạn)
                </button>
                <button
                  type="button"
                  className={DETAIL_SECONDARY_BUTTON}
                  disabled={busy !== null || !dirtyText || !draft.trim()}
                  onClick={() => run("save", () => service.save(documentId, review.versionId, draft), "Đã lưu chữ đã sửa.")}
                >
                  {busy === "save" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Lưu nháp
                </button>
                {(dirtyText || dirtyInfo) && (
                  <button
                    type="button"
                    className={DETAIL_SECONDARY_BUTTON}
                    disabled={busy !== null}
                    onClick={() => {
                      setDraft(review.markdown);
                      setInfo(review.info);
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Bỏ thay đổi
                  </button>
                )}
                <button type="button" className={DANGER_BUTTON} disabled={busy !== null} onClick={() => setRejecting((v) => !v)}>
                  <XCircle className="w-3.5 h-3.5" />
                  Từ chối
                </button>
              </div>
            )}
            {editable && rejecting && (
              <div className="space-y-2 rounded-xl border border-rose-200 dark:border-rose-800/60 p-3">
                <label htmlFor="reject-note" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Lý do từ chối (tài liệu sẽ phải trích xuất lại)
                </label>
                <textarea id="reject-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="w-full rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#071328] p-2 text-xs" />
                <button
                  type="button"
                  className={DANGER_BUTTON}
                  disabled={busy !== null || note.trim().length < 3}
                  onClick={() => run("reject", () => service.reject(documentId, review.versionId, note.trim()), "Đã từ chối bản trích xuất.", true)}
                >
                  {busy === "reject" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                  Xác nhận từ chối
                </button>
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          <section className={`${DETAIL_CARD} p-4 space-y-3`} aria-label="Thông tin văn bản">
            <h2 className={DETAIL_CARD_TITLE}>Thông tin văn bản</h2>
            <InfoFields info={info} onChange={setInfo} disabled search={searchDocuments} documentId={documentId} />
          </section>
          <section className={`${DETAIL_CARD} p-4 space-y-2`} aria-label="Các đoạn đã đưa vào kho">
            <h2 className={DETAIL_CARD_TITLE}>Các đoạn ({review.sections.filter((s) => s.decision === "keep").length} giữ, {review.sections.filter((s) => s.decision !== "keep").length} bỏ)</h2>
            <ul className="space-y-2">
              {review.sections.map((section) => (
                <li key={section.id} className={cn("rounded-xl border p-3", section.decision === "keep" ? "border-[#E3ECF8] dark:border-[#1E3250]" : "border-dashed border-slate-300 dark:border-slate-700 opacity-60")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-xs font-bold text-[#07164F] dark:text-white">{section.path}</p>
                    <span className={cn(BADGE, section.decision === "keep" ? TONE.success : TONE.neutral)}>{section.decision === "keep" ? "Giữ" : "Bỏ"}</span>
                  </div>
                  <p className={DETAIL_MUTED}>{section.pages.length > 0 ? `Trang ${section.pages.join(", ")} · ` : ""}{section.charCount.toLocaleString("vi-VN")} ký tự</p>
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">{section.content}</pre>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {review.events.length > 0 && (
        <section className={`${DETAIL_CARD} p-4`} aria-label="Lịch sử duyệt">
          <h2 className={`${DETAIL_CARD_TITLE} pb-2`}>Lịch sử duyệt</h2>
          <ul className="space-y-1.5">
            {review.events.map((event, index) => (
              <li key={index} className="text-xs text-slate-700 dark:text-slate-300">
                <span className="text-[#64748B] dark:text-[#94A3B8]">{event.at}</span> · <strong>{event.label}</strong>
                {event.delta ? ` (${event.delta})` : ""}
                {event.actor ? ` · ${event.actor}` : ""}
                {event.note ? <span className="block pl-4 text-[#64748B] dark:text-[#94A3B8]">“{event.note}”</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
