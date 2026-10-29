import React from "react";
import { Check } from "lucide-react";
import { RunningState } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED } from "./detailStyles";
import { STAGE_STATUS_META } from "./pipelineMeta";

interface DocumentRunningViewProps {
  state: RunningState;
}

function PageGrid({ pages }: { pages: RunningState["pages"] }) {
  return (
    <div role="list" aria-label="Trạng thái từng trang" className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1.5">
      {Array.from({ length: pages.total }, (_, index) => {
        const page = index + 1;
        const confidence = pages.confidences[index];
        const isDone = page < pages.current;
        const isLow = isDone && confidence < pages.threshold;
        const isCurrent = page === pages.current;
        const label = isDone
          ? `Trang ${page}, đã OCR, tin cậy ${confidence}%${isLow ? ", dưới ngưỡng" : ""}`
          : isCurrent
          ? `Trang ${page}, đang OCR`
          : `Trang ${page}, chờ`;
        return (
          <div
            key={page}
            role="listitem"
            aria-label={label}
            className={cn(
              "h-11 rounded-lg flex flex-col items-center justify-center font-mono text-xs leading-tight",
              isLow && "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-400",
              isDone && !isLow && "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
              isCurrent && "bg-blue-500 text-white ring-[3px] ring-blue-100 dark:ring-blue-950",
              !isDone && !isCurrent && "bg-slate-100 dark:bg-slate-800 text-slate-500"
            )}
          >
            <span className="font-semibold">{page}</span>
            <span className="text-[10px]">{isDone ? `${confidence}%` : isCurrent ? "…" : ""}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Processing tab while a run is in progress (artboard 10). */
export function DocumentRunningView({ state }: DocumentRunningViewProps) {
  const lowPages = state.pages.confidences.filter((value) => value < state.pages.threshold).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4 min-w-0`}>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className={DETAIL_CARD_TITLE}>Tiến trình · {state.branch}</h2>
            <p className={DETAIL_MUTED}>
              Bắt đầu {state.startedAt} · đã chạy {state.elapsed} · {state.worker}
            </p>
          </div>
          <span className="text-2xl font-bold tracking-tight text-blue-600 dark:text-blue-400">{state.progressPercent}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={state.progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ tổng"
          className="h-2 rounded-full bg-blue-50 dark:bg-blue-950/50 overflow-hidden"
        >
          <div className="h-full rounded-full bg-blue-500 transition-[width] duration-500" style={{ width: `${state.progressPercent}%` }} />
        </div>

        <ol>
          {state.steps.map((step, index) => {
            const meta = STAGE_STATUS_META[step.status];
            const isLast = index === state.steps.length - 1;
            const isCurrent = step.status === "running";
            return (
              <li key={step.name} className="flex gap-3.5">
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                      step.status === "pending" ? "border-[1.5px] border-slate-300 dark:border-slate-600 text-slate-400 bg-white dark:bg-transparent" : meta.dot
                    )}
                  >
                    {step.status === "done" ? <Check className="w-3.5 h-3.5" strokeWidth={2.6} /> : index + 1}
                  </span>
                  {!isLast && <span aria-hidden="true" className="flex-1 w-px bg-slate-200 dark:bg-slate-700 my-1" />}
                </div>
                <div className={cn("min-w-0 flex-1 space-y-1", !isLast && "pb-4")}>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span
                      className={cn(
                        "text-sm font-semibold",
                        step.status === "pending" ? "text-[#64748B] dark:text-[#94A3B8]" : "text-[#07164F] dark:text-white"
                      )}
                    >
                      {step.name}
                    </span>
                    <span className={cn("px-2 py-px rounded-full border text-[11px] font-semibold", meta.tone)}>
                      {step.status === "pending" ? "Chờ" : meta.label}
                    </span>
                    <span className="text-[11px] font-mono text-[#94A3B8]">{step.duration ?? "—"}</span>
                  </div>
                  <p className={DETAIL_MUTED}>{step.description}</p>
                  {isCurrent && (
                    <div className="mt-2 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/50 dark:bg-blue-950/20 space-y-3">
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
                        <span>
                          Trang <strong className="font-semibold">{state.pages.current}</strong>/{state.pages.total}
                        </span>
                        <span>Tốc độ {state.pages.speed}</span>
                        <span>
                          Tin cậy trung bình <strong className="font-semibold">{state.pages.average}</strong>
                        </span>
                        {lowPages > 0 && (
                          <span className="font-semibold text-amber-600 dark:text-amber-400">
                            {lowPages} trang đã dưới ngưỡng {state.pages.threshold}%
                          </span>
                        )}
                      </div>
                      <PageGrid pages={state.pages} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="space-y-6">
        <section className={`${DETAIL_CARD} overflow-hidden`}>
          <div className="flex items-center gap-2 px-5 py-3.5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
            <span aria-hidden="true" className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className={DETAIL_CARD_TITLE}>Nhật ký trực tiếp</h2>
          </div>
          <pre className="max-h-72 overflow-auto bg-[#07164F] dark:bg-[#020817] p-4 font-mono text-[11px] leading-relaxed text-blue-50 whitespace-pre-wrap">
            {state.liveLog.join("\n")}
          </pre>
        </section>

        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Thông tin lần chạy</h2>
          <dl className="space-y-2 text-xs">
            {state.info.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-3">
                <dt className="text-[#64748B] dark:text-[#94A3B8]">{term}</dt>
                <dd className="text-right font-semibold text-[#07164F] dark:text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <label className="flex items-start gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 cursor-not-allowed">
            <input type="checkbox" disabled className="mt-0.5 w-4 h-4" />
            Báo cho tôi khi xong hoặc khi cần đối chiếu (cần API thông báo)
          </label>
        </section>

        <section className="p-5 rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-950/20 space-y-1.5">
          <h2 className="text-sm font-bold text-[#07164F] dark:text-white">Trong lúc chờ</h2>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Metadata vẫn sửa được. Huỷ job sẽ xoá kết quả tạm và đưa tài liệu về <strong className="font-semibold">Nháp</strong>;
            không thể tạm dừng giữa chừng một bước. Dự kiến {state.eta}.
          </p>
        </section>
      </div>
    </div>
  );
}
