"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Sparkles,
  AlertTriangle,
  RotateCw,
} from "lucide-react";
import { DocumentProcessingDetails } from "@/types/documentProcessing";

interface ProcessingProgressCardProps {
  processing: DocumentProcessingDetails;
  onReprocess?: () => void;
  isReprocessing?: boolean;
}

export function ProcessingProgressCard({
  processing,
  onReprocess,
  isReprocessing = false,
}: ProcessingProgressCardProps) {
  const isCompleted = processing.status === "completed";
  const isFailed = processing.status === "failed";
  const isRunning = processing.status === "running" || isReprocessing;

  const getStatusBadge = () => {
    if (isCompleted) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Hoàn thành 100%</span>
        </span>
      );
    }
    if (isFailed) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Lỗi xử lý</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 animate-pulse">
        <RotateCw className="w-3.5 h-3.5 animate-spin" />
        <span>Đang xử lý ({processing.progressPercent}%)</span>
      </span>
    );
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-5 transition-colors">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#07164F] dark:text-white tracking-tight">
            Tiến trình xử lý RAG
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Theo dõi quá trình xử lý tài liệu theo từng bước
          </p>
        </div>
        <div>{getStatusBadge()}</div>
      </div>

      {/* Progress Bar & Percentage */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#0866F5] dark:text-[#238BFF]" />
            Giai đoạn hiện tại:{" "}
            <strong className="text-[#0866F5] dark:text-[#238BFF]">
              {processing.currentStageName}
            </strong>
          </span>
          <span className="font-mono font-bold text-sm text-[#07164F] dark:text-white">
            {processing.progressPercent}%
          </span>
        </div>

        {/* Progress Bar Container */}
        <div className="relative w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shadow-inner">
          <div
            className={`h-full transition-all duration-500 rounded-full ${
              isFailed
                ? "bg-rose-500"
                : isCompleted
                ? "bg-gradient-to-r from-emerald-500 to-teal-500"
                : "bg-gradient-to-r from-[#0866F5] via-blue-500 to-indigo-500"
            }`}
            style={{ width: `${processing.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Timestamps & Elapsed Time */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1 text-xs">
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0c1c38] border border-slate-100 dark:border-slate-800/80">
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block">
            Thời điểm bắt đầu
          </span>
          <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
            {processing.startedAt}
          </span>
        </div>

        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0c1c38] border border-slate-100 dark:border-slate-800/80">
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block">
            Thời gian đã xử lý
          </span>
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#0866F5]" />
            {processing.elapsedTime}
          </span>
        </div>

        <div className="col-span-2 sm:col-span-1 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0c1c38] border border-slate-100 dark:border-slate-800/80">
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block">
            Tổng số bước
          </span>
          <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block">
            6 giai đoạn RAG
          </span>
        </div>
      </div>
    </div>
  );
}
