"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Eye, ListChecks, Loader2, PencilLine, RotateCcw, Save, ShieldCheck, XCircle } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { curationSummary } from "@/lib/review";
import type { DocumentReview, SectionDecision } from "@/lib/review";
import type { ReviewService } from "@/services/reviewService";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import { PipelineUnavailable } from "../PipelineUnavailable";
import { BADGE, TONE } from "./liveMeta";

interface LiveReviewTabProps {
  documentId: string;
  service: ReviewService;
  isAdmin: boolean;
  /** Signed URL of the original image, null for other file types (opened in the preview dialog). */
  imageUrl: string | null;
  onOpenOriginal: () => void;
  /** Changes whenever the pipeline moved (jobs, statuses): the review is loaded again. */
  refreshKey: string;
  /** The document state changed (approve, reject, curation): reload the page data. */
  onChanged: () => void;
  showToast: (text: string, type?: "success" | "warning" | "error") => void;
}

const PRIMARY_BUTTON =
  "inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold bg-[#0866F5] text-white hover:bg-[#0757D1] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors";
const DANGER_BUTTON =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-60 cursor-pointer transition-colors";

const REOPEN_TEXT = {
  extraction: {
    question: "Mở lại để sửa nội dung Markdown?",
    success: "Đã mở lại. Sửa nội dung rồi duyệt để index lại.",
  },
  curation: {
    question: "Mở lại để chọn lại các phần được giữ?",
    success: "Đã mở lại. Chọn lại các phần rồi duyệt để index lại.",
  },
} as const;

const STEP_TEXT: Record<DocumentReview["step"], { label: string; tone: string; note: string }> = {
  waiting: {
    label: "Chưa đến bước duyệt",
    tone: TONE.neutral,
    note: "Bản trích xuất chưa hoàn tất (đang trích xuất hoặc còn trang chờ Gemini).",
  },
  extraction: {
    label: "Bước 1 · Duyệt trích xuất",
    tone: TONE.warning,
    note: "Đối chiếu Markdown với file gốc, sửa chỗ sai rồi duyệt. Sau khi duyệt, nội dung được tách thành các phần để sàng lọc.",
  },
  curation: {
    label: "Bước 2 · Sàng lọc nội dung",
    tone: TONE.warning,
    note: "Chọn giữ hoặc loại từng phần. Chỉ các phần được giữ mới được index và dùng để trả lời.",
  },
  indexing: { label: "Đang index", tone: TONE.info, note: "Đang chia chunk và tạo embedding cho các phần được giữ." },
  indexed: { label: "Đã index", tone: TONE.success, note: "Nội dung đã sẵn sàng cho Chat AI học vụ." },
  index_failed: {
    label: "Lỗi index",
    tone: TONE.danger,
    note: "Xem tab Xử lý & nhật ký để biết lý do, sau đó mở lại để index lại.",
  },
  rejected: { label: "Đã từ chối", tone: TONE.danger, note: "Bản trích xuất bị từ chối. Bấm Trích xuất lại để tạo phiên bản mới." },
};

function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

/** HITL 1 (edit and approve the extraction) and HITL 2 (keep or exclude sections) of the current version. */
export function LiveReviewTab({
  documentId,
  service,
  isAdmin,
  imageUrl,
  onOpenOriginal,
  refreshKey,
  onChanged,
  showToast,
}: LiveReviewTabProps) {
  const [review, setReview] = useState<DocumentReview | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [decisions, setDecisions] = useState<Record<string, SectionDecision>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [reopenTarget, setReopenTarget] = useState<keyof typeof REOPEN_TEXT | null>(null);

  const apply = useCallback((next: DocumentReview) => {
    setReview(next);
    setDraft(next.markdown);
    setDecisions(Object.fromEntries(next.sections.map((s) => [s.id, s.decision])));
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

  const dirty = review ? draft !== review.markdown : false;
  const sections = useMemo(
    () => (review ? review.sections.map((s) => ({ ...s, decision: decisions[s.id] ?? s.decision })) : []),
    [review, decisions]
  );
  const summary = curationSummary(sections);

  const run = async (key: string, action: () => Promise<DocumentReview>, success: string, changed = false) => {
    if (!review) return;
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

  if (error && review === undefined) return <PipelineUnavailable title="Không tải được dữ liệu duyệt" description={error} />;
  if (review === undefined) return <p className={`${DETAIL_MUTED} py-10 text-center`}>Đang tải dữ liệu duyệt...</p>;
  if (review === null) {
    return (
      <PipelineUnavailable
        title="Chưa có bản trích xuất để duyệt"
        description="ADMIN bấm Trích xuất để tạo bản nháp trước."
      />
    );
  }

  const step = STEP_TEXT[review.step];
  const canEdit = isAdmin && review.step === "extraction";
  const canCurate = isAdmin && review.step === "curation";
  const canReopen = isAdmin && (review.step === "indexed" || review.step === "index_failed");

  return (
    <div className="space-y-4">
      <div className={`${DETAIL_CARD} p-4 flex flex-wrap items-start justify-between gap-3`}>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn(BADGE, step.tone)}>{step.label}</span>
            <span className={DETAIL_MUTED}>Phiên bản v{review.versionNo}</span>
            {review.step === "indexed" && <span className={cn(BADGE, TONE.success)}>{review.chunkCount} chunk</span>}
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 max-w-3xl">{step.note}</p>
          {!isAdmin && (review.step === "extraction" || review.step === "curation") && (
            <p className={DETAIL_MUTED}>Chỉ ADMIN được sửa và duyệt; bạn đang xem ở chế độ chỉ đọc.</p>
          )}
        </div>
        <button type="button" onClick={onOpenOriginal} className={DETAIL_SECONDARY_BUTTON}>
          <Eye className="w-3.5 h-3.5" />
          Mở file gốc
        </button>
        {canReopen && (
          <div className="w-full space-y-3 border-t border-[#E3ECF8] dark:border-[#1E3250] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={DETAIL_SECONDARY_BUTTON}
                disabled={busy !== null}
                aria-pressed={reopenTarget === "extraction"}
                onClick={() => setReopenTarget((v) => (v === "extraction" ? null : "extraction"))}
              >
                <PencilLine className="w-3.5 h-3.5" />
                Sửa nội dung & index lại
              </button>
              <button
                type="button"
                className={DETAIL_SECONDARY_BUTTON}
                disabled={busy !== null}
                aria-pressed={reopenTarget === "curation"}
                onClick={() => setReopenTarget((v) => (v === "curation" ? null : "curation"))}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Chọn lại các phần & index lại
              </button>
            </div>
            {reopenTarget && (
              <div role="group" aria-label="Xác nhận mở lại" className="space-y-2 rounded-xl border border-amber-200 dark:border-amber-800/60 p-3">
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">{REOPEN_TEXT[reopenTarget].question}</p>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {review.step === "indexed"
                    ? `${review.chunkCount} chunk hiện có sẽ bị xóa và tài liệu ngừng được dùng trong Chat AI học vụ cho tới khi bạn duyệt và index xong.`
                    : "Tài liệu chưa được dùng trong Chat AI học vụ và sẽ chỉ được dùng sau khi bạn duyệt và index xong."}{" "}
                  Chỉnh sửa đã lưu được giữ nguyên và không cần gọi lại Gemini.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={PRIMARY_BUTTON}
                    disabled={busy !== null}
                    onClick={async () => {
                      await run(
                        "reopen",
                        () => service.reopenApproved(documentId, review.versionId, reopenTarget),
                        REOPEN_TEXT[reopenTarget].success,
                        true
                      );
                      setReopenTarget(null);
                    }}
                  >
                    {busy === "reopen" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    Xác nhận mở lại
                  </button>
                  <button type="button" className={DETAIL_SECONDARY_BUTTON} disabled={busy !== null} onClick={() => setReopenTarget(null)}>
                    Hủy
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {(review.step === "extraction" || review.step === "waiting" || review.step === "rejected") && (
        <div className={cn("grid grid-cols-1 gap-4 items-start", imageUrl && "xl:grid-cols-2")}>
          {imageUrl && (
            <section className={`${DETAIL_CARD} p-3`} aria-label="File gốc">
              <h2 className={`${DETAIL_CARD_TITLE} px-1 pb-2`}>File gốc</h2>
              <div className="max-h-[640px] overflow-auto rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50 dark:bg-[#071328]">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                <img src={imageUrl} alt="Ảnh gốc của tài liệu" className="w-full h-auto" />
              </div>
            </section>
          )}
          <section className={`${DETAIL_CARD} p-4 space-y-3 min-w-0`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={DETAIL_CARD_TITLE}>Markdown {review.hasSavedEdit ? "đã chỉnh sửa" : "nháp"}</h2>
              <span className={DETAIL_MUTED}>
                {draft.length.toLocaleString("vi-VN")} ký tự{dirty ? " · chưa lưu" : ""}
              </span>
            </div>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              readOnly={!canEdit}
              spellCheck={false}
              aria-label="Nội dung Markdown"
              className="w-full h-[560px] resize-y rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50 dark:bg-[#071328] p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
            <p className={DETAIL_MUTED}>
              Giữ nguyên các dòng <code>{"<!-- page: N -->"}</code> để biết nội dung thuộc trang nào. Dùng <code>##</code>,{" "}
              <code>###</code> cho tiêu đề: mỗi tiêu đề sẽ là một phần ở bước sàng lọc.
            </p>
            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  disabled={busy !== null || !draft.trim()}
                  onClick={() =>
                    run("approve", () => service.approve(documentId, review.versionId, dirty ? draft : undefined), "Đã duyệt trích xuất. Chuyển sang bước sàng lọc.", true)
                  }
                >
                  {busy === "approve" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  {dirty ? "Lưu & duyệt trích xuất" : "Duyệt trích xuất"}
                </button>
                <button
                  type="button"
                  className={DETAIL_SECONDARY_BUTTON}
                  disabled={busy !== null || !dirty || !draft.trim()}
                  onClick={() => run("save", () => service.save(documentId, review.versionId, draft), "Đã lưu chỉnh sửa.")}
                >
                  {busy === "save" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  Lưu chỉnh sửa
                </button>
                {dirty && (
                  <button type="button" className={DETAIL_SECONDARY_BUTTON} disabled={busy !== null} onClick={() => setDraft(review.markdown)}>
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
            {canEdit && rejecting && (
              <div className="space-y-2 rounded-xl border border-rose-200 dark:border-rose-800/60 p-3">
                <label htmlFor="reject-note" className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Lý do từ chối (tài liệu sẽ phải trích xuất lại)
                </label>
                <textarea
                  id="reject-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#071328] p-2 text-xs"
                />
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
        </div>
      )}

      {sections.length > 0 && review.step !== "extraction" && (
        <section className={`${DETAIL_CARD} p-4 space-y-3`} aria-label="Các phần nội dung">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className={DETAIL_CARD_TITLE}>Các phần nội dung</h2>
            <span className={DETAIL_MUTED}>
              Giữ {summary.kept}/{sections.length} phần · {summary.keptChars.toLocaleString("vi-VN")} ký tự được index
            </span>
          </div>
          <ul className="space-y-2">
            {sections.map((section) => {
              const kept = section.decision === "keep";
              return (
                <li
                  key={section.id}
                  className={cn(
                    "rounded-xl border p-3 transition-colors",
                    kept
                      ? "border-[#E3ECF8] dark:border-[#1E3250]"
                      : "border-dashed border-slate-300 dark:border-slate-700 opacity-60"
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#07164F] dark:text-white">{section.path}</p>
                      <p className={DETAIL_MUTED}>
                        {section.pages.length > 0 ? `Trang ${section.pages.join(", ")} · ` : ""}
                        {section.charCount.toLocaleString("vi-VN")} ký tự
                      </p>
                    </div>
                    {canCurate ? (
                      <div role="radiogroup" aria-label={`Quyết định cho ${section.path}`} className="flex gap-1">
                        {(["keep", "exclude"] as const).map((value) => (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={section.decision === value}
                            onClick={() => setDecisions((prev) => ({ ...prev, [section.id]: value }))}
                            className={cn(
                              "h-7 px-3 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors",
                              section.decision === value
                                ? value === "keep"
                                  ? "bg-emerald-600 text-white"
                                  : "bg-slate-600 text-white"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                            )}
                          >
                            {value === "keep" ? "Giữ" : "Loại"}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className={cn(BADGE, kept ? TONE.success : TONE.neutral)}>{kept ? "Giữ" : "Loại"}</span>
                    )}
                  </div>
                  <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
                    {section.content}
                  </pre>
                </li>
              );
            })}
          </ul>
          {canCurate && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                className={PRIMARY_BUTTON}
                disabled={busy !== null || summary.kept === 0}
                onClick={() =>
                  run(
                    "curate",
                    async () => {
                      const changed = Object.fromEntries(
                        review.sections.filter((s) => decisions[s.id] && decisions[s.id] !== s.decision).map((s) => [s.id, decisions[s.id]])
                      );
                      if (Object.keys(changed).length > 0) await service.decide(documentId, review.versionId, changed);
                      return service.approveCuration(documentId, review.versionId);
                    },
                    "Đã duyệt sàng lọc. Đang index nội dung.",
                    true
                  )
                }
              >
                {busy === "curate" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                Duyệt sàng lọc & index {summary.kept} phần
              </button>
              <button
                type="button"
                className={DETAIL_SECONDARY_BUTTON}
                disabled={busy !== null}
                onClick={() => run("reopen", () => service.reopen(documentId, review.versionId), "Đã quay lại bước duyệt trích xuất.", true)}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Quay lại sửa nội dung
              </button>
            </div>
          )}
        </section>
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
