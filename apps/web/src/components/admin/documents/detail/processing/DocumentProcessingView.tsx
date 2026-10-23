"use client";

import React from "react";
import { DocumentProcessingDetails } from "@/types/documentProcessing";
import { ProcessingProgressCard } from "./ProcessingProgressCard";
import { ProcessingTimeline } from "./ProcessingTimeline";
import { ProcessingMetadataCard } from "./ProcessingMetadataCard";
import { ProcessingResultsCard } from "./ProcessingResultsCard";
import { ProcessingRecentLogs } from "./ProcessingRecentLogs";
import { AlertCircle, RotateCw } from "lucide-react";

interface DocumentProcessingViewProps {
  processing: DocumentProcessingDetails;
  onReprocess: () => void;
  onViewAllLogs: () => void;
  isReprocessing?: boolean;
}

export function DocumentProcessingView({
  processing,
  onReprocess,
  onViewAllLogs,
  isReprocessing = false,
}: DocumentProcessingViewProps) {
  const isFailed = processing.status === "failed";

  return (
    <div className="space-y-6">
      {/* Failed Processing Alert Banner */}
      {isFailed && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                Tiến trình xử lý tài liệu bị gián đoạn ở Giai đoạn {processing.currentStageIndex}
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-1 leading-relaxed">
                Hệ thống không thể hoàn tất việc trích xuất hoặc vector indexing. Bạn có thể kiểm tra nhật ký chi tiết hoặc gửi yêu cầu xử lý lại.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onReprocess}
            disabled={isReprocessing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isReprocessing ? "animate-spin" : ""}`} />
            <span>{isReprocessing ? "Đang gửi yêu cầu..." : "Thử lại toàn bộ"}</span>
          </button>
        </div>
      )}

      {/* Three-Column Responsive Grid matching Section 6:
          Desktop: 42% (5 cols) - 29% (3.5 cols) - 29% (3.5 cols) in a 12-col grid
          Left: 5 cols (approx 42%)
          Middle: 3.5 cols -> 4 cols (33%) or 3.5 cols
          Let's use lg:grid-cols-12 with:
          Left: lg:col-span-5 (~42%)
          Middle: lg:col-span-3 or 4
          Right: lg:col-span-4 or 3
          Let's use xl:grid-cols-12:
          Left: xl:col-span-5
          Middle: xl:col-span-3
          Right: xl:col-span-4
      */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ======================================================== */}
        {/* 1. LEFT COLUMN (~42%): Progress & Timeline                */}
        {/* ======================================================== */}
        <div className="lg:col-span-12 xl:col-span-5 space-y-6">
          <ProcessingProgressCard
            processing={processing}
            onReprocess={onReprocess}
            isReprocessing={isReprocessing}
          />
          <ProcessingTimeline
            stages={processing.stages}
            onRetryStage={() => onReprocess()}
            isRetrying={isReprocessing}
          />
        </div>

        {/* ======================================================== */}
        {/* 2. MIDDLE COLUMN (~29%): Document Metadata                */}
        {/* ======================================================== */}
        <div className="lg:col-span-6 xl:col-span-3 space-y-6">
          <ProcessingMetadataCard
            metadata={processing.metadata}
            status={processing.status}
          />
        </div>

        {/* ======================================================== */}
        {/* 3. RIGHT COLUMN (~29%): Results Metrics & Recent Logs     */}
        {/* ======================================================== */}
        <div className="lg:col-span-6 xl:col-span-4 space-y-6">
          <ProcessingResultsCard
            metrics={processing.metrics}
            status={processing.status}
          />
          <ProcessingRecentLogs
            logs={processing.logs}
            onViewAllLogs={onViewAllLogs}
          />
        </div>
      </div>
    </div>
  );
}
