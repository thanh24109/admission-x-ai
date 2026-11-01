"use client";

import React, { useState } from "react";
import { AlertCircle, Clock3, RefreshCw } from "lucide-react";
import { JOB_STAGE_LABELS, PipelineJob } from "@/lib/ingestion";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import { PipelineUnavailable } from "../PipelineUnavailable";
import { BADGE, JOB_STATUS_META, LOG_TONE, TONE } from "./liveMeta";

interface LiveProcessingTabProps {
  jobs: PipelineJob[] | null;
  error: string | null;
  onReload: () => void;
}

function JobFacts({ job }: { job: PipelineJob }) {
  const facts: [string, string][] = [
    ["Bước", JOB_STAGE_LABELS[job.stage]],
    ["Tạo lúc", job.createdAt],
    ["Bắt đầu", job.startedAt ?? "—"],
    ["Kết thúc", job.finishedAt ?? "—"],
    ["Số lần thử", `${job.attempts}/${job.maxAttempts}`],
    ["Mã job", job.id.slice(0, 8)],
  ];
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2.5">
      {facts.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{label}</dt>
          <dd className="text-xs font-semibold text-[#07164F] dark:text-white truncate">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function JobLog({ job }: { job: PipelineJob }) {
  if (job.log.length === 0) {
    return <p className={`${DETAIL_MUTED} py-4 text-center`}>Job chưa ghi nhật ký.</p>;
  }
  return (
    <ol className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250] max-h-[420px] overflow-y-auto rounded-xl border border-[#E3ECF8] dark:border-[#1E3250]">
      {job.log.map((entry, index) => (
        <li key={index} className="flex items-start gap-3 px-3.5 py-2 text-xs">
          <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums pt-0.5">
            {entry.time}
          </span>
          <span className={cn(BADGE, LOG_TONE[entry.level] ?? TONE.neutral, "text-[10px]")}>{entry.level}</span>
          <span className="text-slate-700 dark:text-slate-300 min-w-0 break-words">{entry.message}</span>
        </li>
      ))}
    </ol>
  );
}

/** Jobs of a document from the API: the latest one with progress and log, then older ones. */
export function LiveProcessingTab({ jobs, error, onReload }: LiveProcessingTabProps) {
  const [openedId, setOpenedId] = useState<string | null>(null);

  if (error && !jobs) {
    return <PipelineUnavailable title="Không tải được tiến trình xử lý" description={error} />;
  }
  if (!jobs) {
    return <p className={`${DETAIL_MUTED} py-10 text-center`}>Đang tải tiến trình xử lý...</p>;
  }
  if (jobs.length === 0) {
    return (
      <PipelineUnavailable
        title="Chưa có lần xử lý nào"
        description="ADMIN bấm Trích xuất để tạo job đầu tiên; tiến độ và nhật ký từng trang sẽ hiện ở đây."
      />
    );
  }

  const [latest, ...older] = jobs;
  const meta = JOB_STATUS_META[latest.status];
  const active = latest.status === "queued" || latest.status === "running";

  return (
    <div className="space-y-6">
      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className={DETAIL_CARD_TITLE}>Lần chạy mới nhất · {JOB_STAGE_LABELS[latest.stage]}</h2>
              <span className={cn(BADGE, meta.tone)}>{meta.label}</span>
            </div>
            <p className={DETAIL_MUTED}>
              {active
                ? "Trang tự cập nhật trong lúc worker xử lý."
                : latest.finishedAt
                  ? `Kết thúc lúc ${latest.finishedAt}`
                  : `Tạo lúc ${latest.createdAt}`}
            </p>
          </div>
          <button type="button" onClick={onReload} className={DETAIL_SECONDARY_BUTTON}>
            <RefreshCw className="w-3.5 h-3.5" />
            Tải lại
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#07164F] dark:text-white">{latest.step ?? (latest.status === "running" ? "Đang tải tệp gốc" : "Đang chờ worker")}</span>
            <span className="tabular-nums text-[#64748B] dark:text-[#94A3B8]">
              {latest.done !== null && latest.total !== null ? `${latest.done}/${latest.total} trang` : ""}
              {latest.percent !== null ? ` · ${latest.percent}%` : ""}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Tiến độ xử lý"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={latest.percent ?? 0}
            className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden"
          >
            <span
              className={cn(
                "block h-full rounded-full transition-all",
                latest.status === "failed" ? "bg-rose-500" : latest.status === "succeeded" ? "bg-emerald-500" : "bg-[#0866F5]"
              )}
              style={{ width: `${latest.percent ?? (active ? 4 : 0)}%` }}
            />
          </div>
        </div>

        {latest.retryAt && (
          <p className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300">
            <Clock3 className="w-3.5 h-3.5" />
            Đang chờ thử lại lúc {latest.retryAt}
            {latest.error ? ` · ${latest.error}` : ""}
          </p>
        )}
        {latest.status === "failed" && latest.error && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 dark:border-rose-800/40 bg-rose-50/70 dark:bg-rose-950/20">
            <AlertCircle className="w-4 h-4 mt-0.5 text-rose-500 shrink-0" />
            <div className="text-xs">
              <p className="font-semibold text-rose-700 dark:text-rose-300">{latest.error}</p>
              {latest.errorCode && <p className="font-mono text-[11px] text-rose-600/80 dark:text-rose-400/80">{latest.errorCode}</p>}
            </div>
          </div>
        )}

        <JobFacts job={latest} />

        <div className="space-y-2">
          <h3 className="text-xs font-bold text-[#07164F] dark:text-white">Nhật ký</h3>
          <JobLog job={latest} />
        </div>
      </section>

      {older.length > 0 && (
        <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-3`}>
          <h2 className={DETAIL_CARD_TITLE}>Các lần chạy trước</h2>
          <ul className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250]">
            {older.map((job) => {
              const jobMeta = JOB_STATUS_META[job.status];
              const opened = openedId === job.id;
              return (
                <li key={job.id} className="py-2.5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setOpenedId(opened ? null : job.id)}
                    aria-expanded={opened}
                    className="w-full flex flex-wrap items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-[#07164F] dark:text-white">
                      {JOB_STAGE_LABELS[job.stage]} · {job.createdAt}
                    </span>
                    <span className="flex items-center gap-2">
                      {job.total !== null && (
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{job.total} trang</span>
                      )}
                      <span className={cn(BADGE, jobMeta.tone)}>{jobMeta.label}</span>
                    </span>
                  </button>
                  {opened && <JobLog job={job} />}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
