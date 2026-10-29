"use client";

import React, { useState } from "react";
import { Check, ImageOff, Play, Undo2 } from "lucide-react";
import { ReviewState } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "./detailStyles";

interface DocumentReviewViewProps {
  state: ReviewState;
}

type Paragraph = ReviewState["focus"]["paragraphs"][number];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Words fixed by the post-check are highlighted; hovering shows what OCR read. */
function CorrectedText({ paragraph }: { paragraph: Paragraph }) {
  if (paragraph.corrections.length === 0) return <>{paragraph.text}</>;
  const originals = new Map(paragraph.corrections.map((item) => [item.word, item.original]));
  const pattern = new RegExp(`(${paragraph.corrections.map((item) => escapeRegExp(item.word)).join("|")})`, "g");
  return (
    <>
      {paragraph.text.split(pattern).map((part, index) =>
        originals.has(part) ? (
          <mark
            key={index}
            title={`OCR gốc: ${originals.get(part)}`}
            className="px-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-inherit"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

/** Extracted content tab while the run waits for the OCR review (artboard 11). */
export function DocumentReviewView({ state }: DocumentReviewViewProps) {
  const [handled, setHandled] = useState<Record<number, boolean>>(() =>
    Object.fromEntries(state.flaggedPages.map((page) => [page.page, page.confirmed]))
  );
  const [selectedPage, setSelectedPage] = useState(state.focus.page);

  const total = state.flaggedPages.length;
  const handledCount = state.flaggedPages.filter((page) => handled[page.page]).length;
  const allHandled = handledCount === total;
  const toggle = (page: number) => setHandled((prev) => ({ ...prev, [page]: !prev[page] }));
  const focus = state.focus;
  const isFocusSelected = selectedPage === focus.page;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 px-5 py-3.5 rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730]">
        <span className="text-sm font-semibold text-[#07164F] dark:text-white">
          Đã xử lý {handledCount}/{total} trang bị gắn cờ
        </span>
        <div aria-hidden="true" className="flex-1 min-w-32 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${(handledCount / total) * 100}%` }} />
        </div>
        <span className={DETAIL_MUTED}>
          {state.autoAcceptedCount} trang còn lại ≥ {state.threshold}% · tự động chấp nhận
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[240px_minmax(0,0.8fr)_minmax(0,1.5fr)] gap-6 items-start">
        <section className={`${DETAIL_CARD} p-4 space-y-2.5`}>
          <h2 className={DETAIL_CARD_TITLE}>Trang cần xem</h2>
          {state.flaggedPages.map((page) => {
            const isSelected = page.page === selectedPage;
            const isDone = handled[page.page];
            const chip = isDone
              ? page.kind === "form"
                ? { label: "Đã bỏ qua", tone: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300" }
                : { label: "Đã xác nhận", tone: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400" }
              : isSelected
              ? { label: "Đang xem", tone: "bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300" }
              : { label: "Chưa xử lý", tone: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400" };
            return (
              <div
                key={page.page}
                className={cn(
                  "rounded-xl border transition-colors",
                  isSelected
                    ? "border-[#0866F5] ring-1 ring-[#0866F5] bg-[#F0F5FD] dark:bg-blue-950/30"
                    : "border-[#E3ECF8] dark:border-[#1E3250]"
                )}
              >
                <button
                  type="button"
                  onClick={() => setSelectedPage(page.page)}
                  aria-pressed={isSelected}
                  className="w-full text-left p-3 space-y-1 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#07164F] dark:text-white">
                    Trang {page.page}
                    <span className={cn("px-2 py-px rounded-full text-[10px] font-semibold", chip.tone)}>{chip.label}</span>
                  </span>
                  <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    <strong className="font-mono font-semibold text-amber-600 dark:text-amber-400">{page.confidence}%</strong> ·{" "}
                    {page.reason}
                  </span>
                </button>
                {page.kind === "form" && (
                  <div className="px-3 pb-3">
                    <button type="button" onClick={() => toggle(page.page)} className={`${DETAIL_SECONDARY_BUTTON} h-8 w-full`}>
                      {isDone ? "Hoàn tác" : "Bỏ qua (biểu mẫu)"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        <section className={`${DETAIL_CARD} overflow-hidden min-w-0`}>
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#E3ECF8] dark:border-[#1E3250]">
            <span className="text-sm font-semibold text-[#07164F] dark:text-white">Ảnh trang {selectedPage}</span>
            <div role="tablist" aria-label="Phiên bản ảnh" className="flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
              <button type="button" role="tab" aria-selected="false" disabled className="h-7 px-2.5 rounded-lg text-[#64748B] disabled:cursor-not-allowed">
                Ảnh gốc
              </button>
              <button type="button" role="tab" aria-selected="true" disabled className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#0A1730] font-semibold text-[#07164F] dark:text-white shadow-xs disabled:cursor-not-allowed">
                Đã tiền xử lý
              </button>
            </div>
          </div>
          <div className="aspect-[3/4] m-4 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071328]/60 flex flex-col items-center justify-center gap-2 text-center px-6">
            <ImageOff className="w-8 h-8 text-slate-300" />
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Ảnh trang và vùng nhận dạng sẽ hiển thị khi pipeline có API trả ảnh trang.
            </p>
          </div>
        </section>

        <section className={`${DETAIL_CARD} overflow-hidden min-w-0`}>
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-[#E3ECF8] dark:border-[#1E3250]">
            <span className="text-sm font-semibold text-[#07164F] dark:text-white flex-1 min-w-[180px]">Kết quả nhận dạng · có thể sửa</span>
            <label className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              OCR lại bằng
              <select disabled className="h-8 px-2 rounded-lg border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-xs disabled:opacity-60">
                <option>Mô hình thị giác (VLM)</option>
                <option>VietOCR + layout</option>
                <option>Tesseract vie</option>
              </select>
            </label>
            <button type="button" disabled title="Cần API pipeline" className={`${DETAIL_SECONDARY_BUTTON} h-8`}>
              <Play className="w-3.5 h-3.5" />
              Chạy
            </button>
          </div>

          {isFocusSelected ? (
            <div className="p-4 space-y-5">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Văn bản</p>
                <div className="space-y-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {focus.paragraphs.map((paragraph) => (
                    <p key={paragraph.text}>
                      <CorrectedText paragraph={paragraph} />
                    </p>
                  ))}
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  Tô vàng: đã tự sửa ở bước Hậu kiểm — di chuột để xem chữ OCR gốc.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">{focus.table.caption}</p>
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{focus.table.size}</span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-[#E3ECF8] dark:border-[#1E3250]">
                  <table className="w-full min-w-[520px] text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-[#071328]/60 text-left">
                        {focus.table.header.map((cell) => (
                          <th key={cell} className="px-2 py-1.5 font-semibold text-slate-600 dark:text-slate-300">
                            {cell}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {focus.table.rows.map((row, rowIndex) => (
                        <tr key={rowIndex} className="border-t border-[#E3ECF8] dark:border-[#1E3250]">
                          {row.map((cell, cellIndex) => {
                            const isLow = focus.table.lowConfidence.some(([r, c]) => r === rowIndex && c === cellIndex);
                            return (
                              <td
                                key={cellIndex}
                                title={isLow ? "Độ tin cậy thấp — đối chiếu với ảnh" : undefined}
                                className={cn(
                                  "px-2 py-1.5 text-slate-700 dark:text-slate-200",
                                  isLow && "bg-amber-50 dark:bg-amber-950/40 outline outline-1 -outline-offset-1 outline-amber-400"
                                )}
                              >
                                {cell}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Ô viền vàng có độ tin cậy thấp.</p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Công thức</p>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#071328]/60 space-y-1 text-xs">
                  <p className="text-[#64748B] dark:text-[#94A3B8]">
                    OCR gốc: <s className="font-mono">{focus.formula.original}</s>
                  </p>
                  <p className="font-semibold text-[#07164F] dark:text-white">Đề xuất: {focus.formula.suggestion}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Mô tả bảng bằng lời · đưa vào embedding</p>
                <p className="p-3 rounded-xl border border-violet-100 dark:border-violet-900/40 bg-violet-50/60 dark:bg-violet-950/20 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  {focus.tableDescription}
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button type="button" disabled title="Cần API pipeline" className={DETAIL_SECONDARY_BUTTON}>
                  <Undo2 className="w-3.5 h-3.5" />
                  Hoàn tác sửa đổi
                </button>
                <button
                  type="button"
                  onClick={() => toggle(focus.page)}
                  className={cn(
                    "inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer",
                    handled[focus.page]
                      ? "border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                      : "bg-[#0866F5] hover:bg-[#0756B5] text-white shadow-xs"
                  )}
                >
                  <Check className="w-3.5 h-3.5" />
                  {handled[focus.page] ? `Đã xác nhận trang ${focus.page} · Hoàn tác` : `Xác nhận trang ${focus.page}`}
                </button>
              </div>
            </div>
          ) : (
            <p className="px-6 py-16 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              Dữ liệu minh họa chỉ có kết quả nhận dạng của trang {focus.page}.
            </p>
          )}
        </section>
      </div>

      <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 px-5 py-3.5 rounded-2xl bg-[#07164F] dark:bg-[#020817] text-white shadow-xl">
        <div className="min-w-0 flex-1 text-xs">
          <p className="text-sm font-semibold">
            {allHandled ? `Đã xử lý đủ ${total}/${total} trang — sẵn sàng tiếp tục` : `Còn ${total - handledCount} trang chưa xử lý`}
          </p>
          <p className="text-blue-100/80">
            Sau khi hoàn tất, pipeline tiếp tục từ bước {state.resumeFrom}. Các chỉnh sửa được lưu kèm người sửa và thời gian.
          </p>
        </div>
        <button
          type="button"
          disabled
          title={allHandled ? "Cần API pipeline" : "Xử lý hết các trang bị gắn cờ trước"}
          className={cn(
            "h-10 px-4 rounded-xl text-xs font-bold disabled:cursor-not-allowed",
            allHandled ? "bg-white text-[#07164F] opacity-80" : "bg-slate-700 text-slate-400"
          )}
        >
          Hoàn tất đối chiếu &amp; tiếp tục
        </button>
      </div>
    </div>
  );
}
