"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Clock3, RefreshCw } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { ApiError } from "@/lib/apiClient";
import { JOB_FILTERS, JOB_STAGE_LABELS, JobFilter, jobsMatching, QueueJob } from "@/lib/ingestion";
import { createIngestionService } from "@/services/ingestionService";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "@/components/admin/documents/detail/detailStyles";
import { BADGE, JOB_STATUS_META } from "@/components/admin/documents/detail/live/liveMeta";
import { FileTypeLabelTile } from "../FileTypeTile";
import { cn } from "@/lib/utils";

// Refresh rate while jobs are waiting or running, and when the queue is idle.
const ACTIVE_POLL_MS = 3000;
const IDLE_POLL_MS = 15000;

const SEGMENT = "p-5 flex flex-col gap-2 min-w-0";
const DIVIDER = "border-l border-[#E3ECF8] dark:border-[#1E3250]";
const LABEL = "text-xs font-medium text-[#64748B] dark:text-[#94A3B8]";
const VALUE = "text-[30px] leading-none font-bold tracking-tight text-[#07164F] dark:text-white";

function JobTitle({ job }: { job: QueueJob }) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      <FileTypeLabelTile type={job.fileType} />
      <div className="min-w-0">
        <Link
          href={`/admin/documents/${job.documentId}?tab=processing`}
          className="block text-sm font-semibold leading-snug text-[#07164F] dark:text-white hover:text-[#0866F5] dark:hover:text-blue-400 transition-colors line-clamp-2"
        >
          {job.documentTitle}
        </Link>
        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          {JOB_STAGE_LABELS[job.stage]}
          {job.versionNo ? ` · phiên bản v${job.versionNo}` : ""} · tạo lúc {job.createdAt}
        </p>
      </div>
    </div>
  );
}

/** /admin/documents/queue from GET /knowledge-documents/jobs: what the worker is doing. */
export function LiveProcessingQueue() {
  const { authFetch } = useAuth();
  const service = useMemo(() => createIngestionService(authFetch), [authFetch]);
  const [queue, setQueue] = useState<{ active: QueueJob[]; recent: QueueJob[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string>("");
  const [filter, setFilter] = useState<JobFilter>("all");

  const load = useCallback(async () => {
    try {
      setQueue(await service.queue(30));
      setError(null);
      setUpdatedAt(new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tải được hàng đợi xử lý.");
    }
  }, [service]);

  const hasActive = (queue?.active.length ?? 0) > 0;
  useEffect(() => {
    load();
    const timer = setInterval(load, hasActive ? ACTIVE_POLL_MS : IDLE_POLL_MS);
    return () => clearInterval(timer);
  }, [load, hasActive]);

  const active = jobsMatching(queue?.active ?? [], filter);
  const running = active.filter((job) => job.status === "running");
  const waiting = active.filter((job) => job.status === "queued");
  const recent = jobsMatching(queue?.recent ?? [], filter);
  const failedRecent = recent.filter((job) => job.status === "failed");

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
              Job xử lý của toàn kho · tự cập nhật{updatedAt ? ` · lần cuối ${updatedAt}` : ""}
            </p>
          </div>
          <button type="button" onClick={load} className={`${DETAIL_SECONDARY_BUTTON} h-10`}>
            <RefreshCw className="w-4 h-4" />
            Tải lại
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 p-3 rounded-xl border border-rose-200 dark:border-rose-800/40 bg-rose-50 dark:bg-rose-950/20 text-xs font-medium text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4" />
          {error}
        </div>
      )}

      <div role="group" aria-label="Lọc theo loại job" className="flex flex-wrap gap-2">
        {JOB_FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value)}
            className={cn(
              "h-9 px-3.5 rounded-xl border text-xs font-semibold transition-colors",
              filter === option.value
                ? "border-[#0866F5] bg-[#0866F5] text-white"
                : "border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0866F5] dark:hover:text-blue-400"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <section
        aria-label="Thống kê hàng đợi"
        className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs overflow-x-auto"
      >
        <div className="grid grid-cols-4 min-w-[680px]">
          <div className={SEGMENT}>
            <span className={LABEL}>Đang chạy</span>
            <span className={cn(VALUE, "text-blue-600 dark:text-blue-400")}>{queue ? running.length : "—"}</span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Worker đang đọc tài liệu</span>
          </div>
          <div className={cn(SEGMENT, DIVIDER)}>
            <span className={LABEL}>Đang chờ</span>
            <span className={VALUE}>{queue ? waiting.length : "—"}</span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Gồm job chờ thử lại</span>
          </div>
          <div className={cn(SEGMENT, DIVIDER, failedRecent.length > 0 && "bg-rose-50/60 dark:bg-rose-950/20")}>
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Lỗi gần đây</span>
            <span className={cn(VALUE, "text-rose-600 dark:text-rose-400")}>{queue ? failedRecent.length : "—"}</span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Trong {recent.length} job vừa xong</span>
          </div>
          <div className={cn(SEGMENT, DIVIDER)}>
            <span className={LABEL}>Hoàn tất gần đây</span>
            <span className={cn(VALUE, "text-emerald-600 dark:text-emerald-400")}>
              {queue ? recent.filter((job) => job.status === "succeeded").length : "—"}
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Job xử lý thành công</span>
          </div>
        </div>
      </section>

      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
        <h2 className={DETAIL_CARD_TITLE}>Đang chạy và đang chờ</h2>
        {!queue ? (
          <p className={DETAIL_MUTED}>Đang tải hàng đợi...</p>
        ) : active.length === 0 ? (
          <p className={DETAIL_MUTED}>
            {filter === "all"
              ? "Không có job nào đang chạy hoặc đang chờ. ADMIN bấm Trích xuất ở danh sách Nguồn tri thức để thêm job."
              : "Không có job loại này đang chạy hoặc đang chờ."}
          </p>
        ) : (
          <ul className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250]">
            {active.map((job) => {
              const meta = JOB_STATUS_META[job.status];
              return (
                <li key={job.id} className="py-3.5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_280px] gap-3 items-center">
                  <JobTitle job={job} />
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className={cn(BADGE, meta.tone)}>{meta.label}</span>
                      <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        {job.retryAt ? (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                            <Clock3 className="w-3 h-3" />
                            Thử lại lúc {job.retryAt}
                          </span>
                        ) : job.done !== null && job.total !== null ? (
                          `${job.done}/${job.total} trang · ${job.percent ?? 0}%`
                        ) : (
                          job.step ?? (job.status === "running" ? "Đang tải tệp gốc" : "Chờ worker")
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <span
                        className="block h-full rounded-full bg-[#0866F5] transition-all"
                        style={{ width: `${job.percent ?? (job.status === "running" ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
        <h2 className={DETAIL_CARD_TITLE}>Vừa xong</h2>
        {!queue ? (
          <p className={DETAIL_MUTED}>Đang tải...</p>
        ) : recent.length === 0 ? (
          <p className={DETAIL_MUTED}>Chưa có job nào hoàn tất.</p>
        ) : (
          <ul className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250]">
            {recent.map((job) => {
              const meta = JOB_STATUS_META[job.status];
              return (
                <li key={job.id} className="py-3 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-2 items-center">
                  <JobTitle job={job} />
                  <div className="flex flex-col md:items-end gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    <span className={cn(BADGE, meta.tone)}>{meta.label}</span>
                    <span>
                      {job.total !== null ? `${job.total} trang · ` : ""}
                      {job.finishedAt ?? job.createdAt}
                    </span>
                    {job.status === "failed" && job.error && (
                      <span className="max-w-[320px] text-rose-600 dark:text-rose-400 md:text-right">{job.error}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
