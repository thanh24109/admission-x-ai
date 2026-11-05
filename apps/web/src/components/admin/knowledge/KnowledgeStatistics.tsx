"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, Clock3, TrendingUp } from "lucide-react";
import { KnowledgeStatsData } from "@/types/knowledgeDocument";
import { cn } from "@/lib/utils";

interface KnowledgeStatisticsProps {
  stats: KnowledgeStatsData;
  /** Shows only failed documents in the table below. */
  onShowFailed: () => void;
  /** Shows only the documents of one list status (sample statistics: "review"). */
  onShowStatus?: (status: string) => void;
}

const SEGMENT = "p-5 flex flex-col gap-3 min-w-0";
const DIVIDER = "border-l border-[#E3ECF8] dark:border-[#1E3250]";
const LABEL = "text-xs font-medium text-[#64748B] dark:text-[#94A3B8]";
const VALUE = "text-[30px] leading-none font-bold tracking-tight text-[#07164F] dark:text-white";

function formatCount(value: number): string {
  return value.toLocaleString("vi-VN");
}

/** Ring showing the share of indexed documents. */
function IndexedRing({ indexed, total }: { indexed: number; total: number }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const ratio = total > 0 ? indexed / total : 0;
  return (
    <svg
      role="img"
      aria-label={`${Math.round(ratio * 100)}% tài liệu đã index`}
      viewBox="0 0 56 56"
      className="w-[72px] h-[72px] shrink-0"
    >
      <circle
        cx="28"
        cy="28"
        r={radius}
        fill="none"
        strokeWidth="7"
        className="stroke-emerald-50 dark:stroke-emerald-950/60"
      />
      <circle
        cx="28"
        cy="28"
        r={radius}
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${ratio * circumference} ${circumference}`}
        transform="rotate(-90 28 28)"
        className="stroke-emerald-500 transition-[stroke-dasharray] duration-500"
      />
      <text
        x="28"
        y="32"
        textAnchor="middle"
        className="fill-emerald-600 dark:fill-emerald-400 text-[12px] font-bold"
      >
        {Math.round(ratio * 100)}%
      </text>
    </svg>
  );
}

/** One row of statistics: each figure has its own visual, the failed one stands out. */
export function KnowledgeStatistics({ stats, onShowFailed, onShowStatus }: KnowledgeStatisticsProps) {
  const queued = stats.pending - stats.processing;
  const distribution = [
    { label: "Đã index", value: stats.indexed, className: "bg-emerald-500" },
    { label: "Đang xử lý", value: stats.processing, className: "bg-blue-500" },
    { label: "Chờ xử lý", value: queued, className: "bg-amber-400" },
    { label: "Lỗi", value: stats.failed, className: "bg-rose-500" },
  ].filter((part) => part.value > 0);
  const hasFailures = stats.failed > 0;
  const expiring = stats.expiringSoon;
  // Sample statistics follow the design: review and failures are one "manual work" figure.
  const review = stats.review;
  const manual = (review ?? 0) + stats.failed;

  return (
    <section
      aria-label="Thống kê nguồn tri thức"
      className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs overflow-x-auto transition-colors"
    >
      <div
        className={cn(
          "grid",
          expiring && review === undefined
            ? "grid-cols-[1.25fr_1.15fr_1fr_1fr_1.15fr_1.15fr] min-w-[1120px]"
            : "grid-cols-[1.25fr_1.15fr_1fr_1.15fr_1.15fr] min-w-[960px]"
        )}
      >
        {/* 1. Total, with the share of each status */}
        <div className={SEGMENT}>
          <div className="flex items-center justify-between gap-2">
            <span className={LABEL}>Tổng tài liệu</span>
            {stats.addedLast7Days > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-3.5 h-3.5" />+{formatCount(stats.addedLast7Days)} / 7 ngày
              </span>
            )}
          </div>
          <span className={VALUE}>{formatCount(stats.total)}</span>
          <div
            role="img"
            aria-label={distribution.map((part) => `${part.label}: ${part.value}`).join(", ")}
            className="flex h-2 gap-0.5 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800"
          >
            {distribution.map((part) => (
              <span key={part.label} className={part.className} style={{ flexGrow: part.value }} />
            ))}
          </div>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            {stats.formats?.length
              ? stats.formats.map((format) => `${format.label} ${formatCount(format.count)}`).join(" · ")
              : "Phân bổ theo trạng thái"}
          </span>
        </div>

        {/* 2. Indexed share */}
        <div className={cn(SEGMENT, DIVIDER, "flex-row items-center gap-4")}>
          <IndexedRing indexed={stats.indexed} total={stats.total} />
          <div className="flex flex-col gap-1.5 min-w-0">
            <span className={LABEL}>{review !== undefined ? "Đang phục vụ chatbot" : "Đã index"}</span>
            <span className={VALUE}>
              {formatCount(stats.indexed)}
              <span className="text-sm font-medium text-slate-400"> / {formatCount(stats.total)}</span>
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {review !== undefined ? "Đã index · còn hiệu lực" : "Sẵn sàng phục vụ RAG"}
            </span>
          </div>
        </div>

        {/* 3. Running now */}
        <div className={cn(SEGMENT, DIVIDER)}>
          <div className="flex items-center justify-between gap-2">
            <span className={LABEL}>Đang xử lý</span>
            {stats.processing > 0 && (
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full bg-blue-500 ring-4 ring-blue-100 dark:ring-blue-950 animate-pulse"
              />
            )}
          </div>
          <span className={cn(VALUE, stats.processing > 0 && "text-blue-600 dark:text-blue-400")}>
            {formatCount(stats.processing)}
          </span>
          {stats.processingStages && (
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{stats.processingStages}</span>
          )}
          <Link
            href="/admin/documents/queue"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866F5] dark:text-blue-400 hover:underline self-start"
          >
            Xem hàng đợi <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* 4–5 (sample statistics): waiting for approval and failures together */}
        {review !== undefined && (
          <div className={cn(SEGMENT, DIVIDER, manual > 0 && "bg-rose-50/60 dark:bg-rose-950/20")}>
            <div className="flex items-center justify-between gap-2">
              <span className={cn("text-xs", manual > 0 ? "font-semibold text-rose-600 dark:text-rose-400" : LABEL)}>
                Cần xử lý thủ công
              </span>
              <AlertTriangle
                aria-hidden="true"
                className={cn("w-4 h-4", manual > 0 ? "text-rose-500" : "text-slate-300 dark:text-slate-600")}
              />
            </div>
            <span className={cn(VALUE, manual > 0 && "text-rose-600 dark:text-rose-400")}>{formatCount(manual)}</span>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => onShowStatus?.("review")}
                className="text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                {formatCount(review)} chờ duyệt
              </button>
              <button
                type="button"
                onClick={onShowFailed}
                className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                {formatCount(stats.failed)} lỗi <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}

        {/* 4. Waiting in the queue */}
        {review === undefined && (
          <div className={cn(SEGMENT, DIVIDER)}>
            <div className="flex items-center justify-between gap-2">
              <span className={LABEL}>Chờ xử lý</span>
              <Clock3 aria-hidden="true" className="w-4 h-4 text-amber-500" />
            </div>
            <span className={cn(VALUE, queued > 0 && "text-amber-600 dark:text-amber-400")}>
              {formatCount(queued)}
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Chưa dùng để trả lời
            </span>
          </div>
        )}

        {/* 5. Failures: highlighted while there is something to fix */}
        {review === undefined && (
          <div
            className={cn(
              SEGMENT,
              DIVIDER,
              hasFailures && "bg-rose-50/60 dark:bg-rose-950/20"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={cn(
                  "text-xs",
                  hasFailures
                    ? "font-semibold text-rose-600 dark:text-rose-400"
                    : "font-medium text-[#64748B] dark:text-[#94A3B8]"
                )}
              >
                Có lỗi
              </span>
              <AlertTriangle
                aria-hidden="true"
                className={cn("w-4 h-4", hasFailures ? "text-rose-500" : "text-slate-300 dark:text-slate-600")}
              />
            </div>
            <span className={cn(VALUE, hasFailures && "text-rose-600 dark:text-rose-400")}>
              {formatCount(stats.failed)}
            </span>
            {hasFailures ? (
              <button
                type="button"
                onClick={onShowFailed}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline self-start cursor-pointer"
              >
                Xem tài liệu lỗi <ArrowRight className="w-3 h-3" />
              </button>
            ) : (
              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Không có tài liệu lỗi</span>
            )}
          </div>
        )}

        {/* 6. Sample statistics only: validity ending within 14 days */}
        {expiring && (
          <div className={cn(SEGMENT, DIVIDER)}>
            <div className="flex items-center justify-between gap-2">
              <span className={LABEL}>Sắp hết hiệu lực</span>
              <CalendarClock aria-hidden="true" className="w-4 h-4 text-amber-500" />
            </div>
            <span className={cn(VALUE, expiring.count > 0 && "text-amber-600 dark:text-amber-400")}>
              {formatCount(expiring.count)}
            </span>
            <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              14 ngày tới · {expiring.note}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
