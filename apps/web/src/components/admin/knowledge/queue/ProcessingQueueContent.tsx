import React from "react";
import Link from "next/link";
import { AlertCircle, ArrowDown, ArrowUp, BellRing, Clock3, Pause, RotateCw, X } from "lucide-react";
import { ProcessingQueueSnapshot, RecentJob, WaitingJob } from "@/types/processingQueue";
import { SampleDataNotice } from "@/components/admin/documents/detail/SampleDataNotice";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "@/components/admin/documents/detail/detailStyles";
import { cn } from "@/lib/utils";

interface ProcessingQueueContentProps {
  queue: ProcessingQueueSnapshot;
}

const PRIORITY_META: Record<WaitingJob["priority"], { label: string; tone: string }> = {
  high: { label: "Cao", tone: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40" },
  normal: { label: "Bình thường", tone: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700" },
  low: { label: "Thấp", tone: "bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700" },
};

const OUTCOME_TONE: Record<RecentJob["outcome"], string> = {
  completed: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400",
  failed: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400",
  skipped: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
  cancelled: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400",
};

const SEGMENT = "p-5 flex flex-col gap-3 min-w-0";
const DIVIDER = "border-l border-[#E3ECF8] dark:border-[#1E3250]";
const LABEL = "text-xs font-medium text-[#64748B] dark:text-[#94A3B8]";
const VALUE = "text-[30px] leading-none font-bold tracking-tight text-[#07164F] dark:text-white";

/** /admin/documents/queue: every ingestion job of the knowledge base (artboard 09). */
export function ProcessingQueueContent({ queue }: ProcessingQueueContentProps) {
  const errors = queue.attention.filter((item) => item.kind === "error").length;
  const approvals = queue.attention.length - errors;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <Link href="/admin" className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors">
            Tổng quan
          </Link>
          <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
          <Link href="/admin/documents" className="hover:text-[#0866F5] dark:hover:text-[#3B82F6] transition-colors">
            Kho tri thức RAG
          </Link>
          <span className="text-[#CBD5E1] dark:text-[#334155] select-none">/</span>
          <span aria-current="page" className="font-medium text-[#07164F] dark:text-[#F1F6FF]">
            Hàng đợi xử lý
          </span>
        </nav>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[28px] lg:text-[30px] font-bold text-[#07164F] dark:text-white tracking-tight leading-tight">
              Hàng đợi xử lý
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-1">
              Mọi job ingestion trên toàn kho · cập nhật lúc {queue.updatedAt}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Worker song song
              <select
                disabled
                defaultValue={queue.workers.total}
                className="h-10 px-3 rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-sm text-[#07164F] dark:text-white disabled:opacity-60"
              >
                {[2, 4, 6, 8].map((count) => (
                  <option key={count}>{count}</option>
                ))}
              </select>
            </label>
            <button type="button" disabled title="Cần API hàng đợi" className={`${DETAIL_SECONDARY_BUTTON} h-10`}>
              <Pause className="w-4 h-4" />
              Tạm dừng hàng đợi
            </button>
          </div>
        </div>
      </div>

      <SampleDataNotice message="Hàng đợi xử lý chưa có API; các job dưới đây là mẫu để minh họa giao diện." />

      <section
        aria-label="Thống kê hàng đợi"
        className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs overflow-x-auto"
      >
        <div className="grid grid-cols-4 min-w-[760px]">
          <div className={SEGMENT}>
            <span className={LABEL}>Đang chạy</span>
            <span className={cn(VALUE, "text-blue-600 dark:text-blue-400")}>
              {queue.workers.busy}
              <span className="text-sm font-medium text-slate-400"> / {queue.workers.total} worker</span>
            </span>
            <div aria-hidden="true" className="flex gap-1">
              {Array.from({ length: queue.workers.total }, (_, index) => (
                <span
                  key={index}
                  className={cn("h-1.5 flex-1 rounded-full", index < queue.workers.busy ? "bg-blue-500" : "bg-slate-200 dark:bg-slate-700")}
                />
              ))}
            </div>
          </div>
          <div className={cn(SEGMENT, DIVIDER)}>
            <span className={LABEL}>Đang chờ</span>
            <span className={VALUE}>{queue.waiting.length}</span>
            <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              <Clock3 className="w-3.5 h-3.5" />
              Dự kiến xong hết lúc {queue.waitingEta}
            </span>
          </div>
          <div className={cn(SEGMENT, DIVIDER, queue.attention.length > 0 && "bg-rose-50/60 dark:bg-rose-950/20")}>
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Cần thao tác</span>
            <span className={cn(VALUE, "text-rose-600 dark:text-rose-400")}>{queue.attention.length}</span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {errors} lỗi · {approvals} chờ duyệt
            </span>
          </div>
          <div className={cn(SEGMENT, DIVIDER)}>
            <span className={LABEL}>Hoàn tất 24 giờ qua</span>
            <span className={cn(VALUE, "text-emerald-600 dark:text-emerald-400")}>{queue.completed24h.count}</span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Trung bình {queue.completed24h.average} / tài liệu
            </span>
          </div>
        </div>
      </section>

      {queue.attention.length > 0 && (
        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Cần thao tác</h2>
          {queue.attention.map((item) => {
            const isError = item.kind === "error";
            return (
              <div
                key={item.title}
                className={cn(
                  "flex flex-wrap items-center gap-3 p-3.5 rounded-xl border",
                  isError
                    ? "border-rose-200 dark:border-rose-900/50 bg-rose-50/60 dark:bg-rose-950/20"
                    : "border-amber-200 dark:border-amber-900/50 bg-amber-50/60 dark:bg-amber-950/20"
                )}
              >
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap",
                    isError
                      ? "border-rose-200 dark:border-rose-800/40 bg-white dark:bg-transparent text-rose-600 dark:text-rose-400"
                      : "border-amber-200 dark:border-amber-800/40 bg-white dark:bg-transparent text-amber-600 dark:text-amber-400"
                  )}
                >
                  {item.label}
                </span>
                <div className="min-w-0 flex-1">
                  {item.href ? (
                    <Link href={item.href} className="block text-sm font-semibold text-[#07164F] dark:text-white hover:text-[#0866F5] dark:hover:text-blue-400">
                      {item.title}
                    </Link>
                  ) : (
                    <p className="text-sm font-semibold text-[#07164F] dark:text-white">{item.title}</p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-slate-300">{item.detail}</p>
                </div>
                <button type="button" disabled title="Cần API hàng đợi" className={DETAIL_SECONDARY_BUTTON}>
                  {isError ? <RotateCw className="w-3.5 h-3.5" /> : <BellRing className="w-3.5 h-3.5" />}
                  {item.action}
                </button>
              </div>
            );
          })}
        </section>
      )}

      <section className={`${DETAIL_CARD} overflow-hidden`}>
        <div className="flex items-center gap-2 px-5 py-4 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <h2 className={DETAIL_CARD_TITLE}>Đang chạy</h2>
          <span aria-hidden="true" className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-[#071328]/60 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3 px-5">Tài liệu</th>
                <th className="py-3 px-3">Loại job</th>
                <th className="py-3 px-3 w-64">Tiến độ</th>
                <th className="py-3 px-3">Bắt đầu · còn lại</th>
                <th className="py-3 px-5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {queue.running.map((job) => (
                <tr key={job.title} className="border-t border-[#E3ECF8]/70 dark:border-[#1E3250]/70 align-top">
                  <td className="py-3.5 px-5 max-w-[340px]">
                    {job.href ? (
                      <Link href={job.href} className="block text-sm font-semibold text-[#07164F] dark:text-white hover:text-[#0866F5] dark:hover:text-blue-400">
                        {job.title}
                      </Link>
                    ) : (
                      <span className="block text-sm font-semibold text-[#07164F] dark:text-white">{job.title}</span>
                    )}
                    <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{job.subtitle}</span>
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {job.kind}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="space-y-1">
                      <div className="flex justify-between gap-2 font-semibold text-[#07164F] dark:text-white">
                        <span>{job.step}</span>
                        <span className="font-mono text-blue-600 dark:text-blue-400">{job.percent}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-blue-50 dark:bg-blue-950/50 overflow-hidden">
                        <div className="h-full rounded-full bg-blue-500" style={{ width: `${job.percent}%` }} />
                      </div>
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{job.detail}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <span className="block font-mono text-slate-700 dark:text-slate-300">{job.startedAt}</span>
                    <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{job.eta}</span>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      disabled
                      title="Cần API hàng đợi"
                      className={`${DETAIL_SECONDARY_BUTTON} h-8 text-rose-600 dark:text-rose-400`}
                    >
                      Huỷ
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <div className="space-y-0.5">
            <h2 className={DETAIL_CARD_TITLE}>Đang chờ</h2>
            <p className={DETAIL_MUTED}>Sắp xếp theo ưu tiên, rồi thời gian gửi</p>
          </div>
          <ol className="space-y-2">
            {queue.waiting.map((job, index) => {
              const priority = PRIORITY_META[job.priority];
              return (
                <li key={job.title} className="flex items-center gap-3 p-3 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250]">
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#07164F] dark:text-white truncate" title={job.title}>
                      {job.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">{job.subtitle}</p>
                  </div>
                  <span className={cn("px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap", priority.tone)}>
                    {priority.label}
                  </span>
                  <div className="flex items-center gap-0.5 text-slate-400">
                    {[
                      { icon: ArrowUp, label: "Đưa lên" },
                      { icon: ArrowDown, label: "Đưa xuống" },
                      { icon: X, label: "Huỷ job" },
                    ].map(({ icon: Icon, label }) => (
                      <button
                        key={label}
                        type="button"
                        disabled
                        aria-label={label}
                        title={`${label} (cần API hàng đợi)`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className={`${DETAIL_CARD} p-5 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Gần đây</h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {queue.recent.map((job) => (
              <li key={`${job.title}-${job.time}`} className="flex items-center gap-3 py-2.5">
                <span className={cn("px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap", OUTCOME_TONE[job.outcome])}>
                  {job.outcome === "failed" && <AlertCircle className="inline w-3 h-3 mr-1 -mt-px" />}
                  {job.label}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#07164F] dark:text-white truncate" title={job.title}>
                    {job.title}
                  </p>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">{job.detail}</p>
                </div>
                <span className="font-mono text-xs text-[#94A3B8]">{job.time}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
