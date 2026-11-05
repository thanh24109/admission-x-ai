"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertCircle, Check, Pause, RotateCw } from "lucide-react";
import { FailureState } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED } from "./detailStyles";

interface DocumentFailureViewProps {
  state: FailureState;
}

const HANDLING_META: Record<FailureState["catalog"][number]["handling"], { label: string; tone: string }> = {
  auto: { label: "Tự thử lại", tone: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400" },
  manual: { label: "Cần người", tone: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300" },
  not_error: { label: "Không phải lỗi", tone: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300" },
  no_retry: { label: "Không chạy lại", tone: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400" },
};

/** "Hàng đợi xử lý" in a hint becomes a link to the queue page. */
function HintText({ text }: { text: string }) {
  const marker = "Hàng đợi xử lý";
  const index = text.indexOf(marker);
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <Link href="/admin/documents/queue" className="font-semibold text-[#0866F5] dark:text-blue-400 hover:underline">
        {marker}
      </Link>
      {text.slice(index + marker.length)}
    </>
  );
}

/** Processing tab of a failed run (artboard 12). */
export function DocumentFailureView({ state }: DocumentFailureViewProps) {
  const [option, setOption] = useState(state.retryOptions.find((item) => item.recommended)?.id ?? state.retryOptions[0].id);
  const [batchSize, setBatchSize] = useState(state.batchSize);
  const selected = state.retryOptions.find((item) => item.id === option) ?? state.retryOptions[0];
  // Steps are numbered by the pipeline; the manual review wait has no number.
  const stepNumbers = state.steps.reduce<number[]>(
    (numbers, step) => [...numbers, (numbers.at(-1) ?? 0) + (step.status === "paused" ? 0 : 1)],
    []
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
      <div className="space-y-6 min-w-0">
        <section className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-white dark:bg-[#0A1730] shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-start gap-3 p-5 bg-rose-50/70 dark:bg-rose-950/20 border-b border-rose-100 dark:border-rose-900/40">
            <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-rose-700 dark:text-rose-300">
                Bước {state.stepNumber} · {state.stepName} thất bại
              </h2>
              <p className={DETAIL_MUTED}>
                {state.failedAt} · {state.attempts}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0A1730] border border-rose-200 dark:border-rose-900/50 font-mono text-xs font-bold text-rose-600 dark:text-rose-400">
              {state.code} · {state.httpStatus}
            </span>
          </div>
          <div className="p-5 space-y-4">
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {state.facts.map(([term, value]) => (
                <div key={term} className="p-3 rounded-xl bg-slate-50 dark:bg-[#071328]/60">
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">{term}</dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#07164F] dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Nguyên nhân</p>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{state.cause}</p>
            </div>
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Gợi ý xử lý</p>
              <ol className="space-y-2">
                {state.hints.map((hint, index) => (
                  <li key={hint} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                    <span
                      aria-hidden="true"
                      className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0866F5] dark:text-blue-300 text-[11px] font-bold flex items-center justify-center shrink-0 mt-px"
                    >
                      {index + 1}
                    </span>
                    <span>
                      <HintText text={hint} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <details className="group rounded-xl border border-[#E3ECF8] dark:border-[#1E3250]">
              <summary className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                Chi tiết kỹ thuật
              </summary>
              <pre className="mx-3.5 mb-3.5 p-3 rounded-lg bg-[#07164F] dark:bg-[#020817] font-mono text-[11px] leading-relaxed text-blue-50 overflow-x-auto">
                {state.technical}
              </pre>
            </details>
          </div>
        </section>

        <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
          <h2 className={DETAIL_CARD_TITLE}>Chạy lại</h2>
          <div role="radiogroup" aria-label="Chạy lại từ đâu" className="space-y-2.5">
            {state.retryOptions.map((item) => {
              const isSelected = item.id === option;
              return (
                <label
                  key={item.id}
                  className={cn(
                    "flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors",
                    isSelected
                      ? "border-[#0866F5] ring-1 ring-[#0866F5] bg-[#F0F5FD] dark:bg-blue-950/30"
                      : "border-[#E3ECF8] dark:border-[#1E3250] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  )}
                >
                  <input
                    type="radio"
                    name="retry-option"
                    checked={isSelected}
                    onChange={() => setOption(item.id)}
                    className="mt-0.5 accent-[#0866F5]"
                  />
                  <span className="space-y-0.5">
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#07164F] dark:text-white">
                      {item.title}
                      {item.recommended && (
                        <span className="px-1.5 py-px rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                          Khuyến nghị
                        </span>
                      )}
                    </span>
                    <span className="block text-xs text-[#64748B] dark:text-[#94A3B8]">{item.description}</span>
                    <span
                      className={cn(
                        "block text-[11px] font-medium",
                        item.safe ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                      )}
                    >
                      {item.note}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex flex-wrap items-end gap-4 pt-1">
            <label className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Batch size cho lần chạy này</span>
              <input
                type="number"
                min={1}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value) || 1)}
                className="w-28 h-10 px-3 text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-[#07164F] dark:text-slate-100"
              />
            </label>
            <label className="flex items-center gap-2 h-10 text-xs text-slate-500 cursor-not-allowed">
              <input type="checkbox" disabled className="w-4 h-4" />
              Chờ 60 giây theo retry-after rồi mới chạy
            </label>
            <button
              type="button"
              disabled
              title="Cần API pipeline"
              className="ml-auto inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#0866F5] text-white text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCw className="w-3.5 h-3.5" />
              {selected.label}
            </button>
          </div>
        </section>

        <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Các bước của lần chạy #1</h2>
          <ol className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.steps.map((step, index) => {
              return (
                <li key={step.name} className="flex items-center gap-3 py-2.5 text-xs">
                  <span
                    className={cn(
                      "w-6 h-6 rounded-full flex items-center justify-center font-bold shrink-0",
                      step.status === "done" && "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400",
                      step.status === "paused" && "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400",
                      step.status === "failed" && "bg-rose-600 text-white",
                      step.status === "pending" && "bg-slate-100 text-slate-500 dark:bg-slate-800"
                    )}
                  >
                    {step.status === "done" ? (
                      <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    ) : step.status === "paused" ? (
                      <Pause className="w-3 h-3" />
                    ) : step.status === "failed" ? (
                      "!"
                    ) : (
                      stepNumbers[index]
                    )}
                  </span>
                  <span
                    className={cn(
                      "w-56 shrink-0 font-semibold",
                      step.status === "failed" && "text-rose-600 dark:text-rose-400",
                      step.status === "pending" ? "text-[#64748B] dark:text-[#94A3B8]" : "text-[#07164F] dark:text-white"
                    )}
                  >
                    {step.name}
                  </span>
                  <span className="flex-1 min-w-0 truncate text-[#64748B] dark:text-[#94A3B8]">{step.note}</span>
                  <span className="font-mono text-[#94A3B8]">{step.duration ?? "—"}</span>
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <div className="space-y-6">
        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Nếu chưa ai xử lý</h2>
          <label className="flex items-start gap-2 text-xs text-slate-500 cursor-not-allowed">
            <input type="checkbox" disabled className="mt-0.5 w-4 h-4" />
            {state.autoRetry}
          </label>
          <p className={DETAIL_MUTED}>{state.notified}</p>
        </section>

        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Danh mục lỗi &amp; cách xử lý</h2>
          <ul className="space-y-2">
            {state.catalog.map((entry) => {
              const meta = HANDLING_META[entry.handling];
              const isCurrent = entry.code === state.code;
              return (
                <li
                  key={entry.code}
                  className={cn(
                    "p-3 rounded-xl space-y-1",
                    isCurrent ? "bg-rose-50 dark:bg-rose-950/30 ring-1 ring-rose-200 dark:ring-rose-900/50" : "bg-slate-50 dark:bg-[#071328]/60"
                  )}
                >
                  <span className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-mono font-bold text-[#07164F] dark:text-white">{entry.code}</span>
                    <span className="text-[#64748B] dark:text-[#94A3B8]">· {entry.stage}</span>
                    <span className={cn("ml-auto px-1.5 py-px rounded-md text-[10px] font-semibold", meta.tone)}>{meta.label}</span>
                  </span>
                  <span className="block text-[11px] text-slate-600 dark:text-slate-300">{entry.fix}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
