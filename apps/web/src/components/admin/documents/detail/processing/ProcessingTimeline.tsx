"use client";

import React, { useState } from "react";
import {
  Check,
  RotateCw,
  Clock,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileUp,
  FileSearch,
  Scissors,
  Cpu,
  Database,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { ProcessingStage, ProcessingStatus } from "@/types/documentProcessing";

interface ProcessingTimelineProps {
  stages: ProcessingStage[];
  onRetryStage?: (stageId: string) => void;
  isRetrying?: boolean;
}

export function ProcessingTimeline({
  stages,
  onRetryStage,
  isRetrying = false,
}: ProcessingTimelineProps) {
  const [expandedStageIds, setExpandedStageIds] = useState<Record<string, boolean>>({
    extract: true,
    chunk: true,
    embedding: true,
  });

  const toggleExpand = (id: string) => {
    setExpandedStageIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getStageIcon = (stage: ProcessingStage) => {
    switch (stage.id) {
      case "upload":
        return FileUp;
      case "extract":
        return FileSearch;
      case "chunk":
        return Scissors;
      case "embedding":
        return Cpu;
      case "indexing":
        return Database;
      case "completed":
        return CheckCircle;
      default:
        return FileSearch;
    }
  };

  const renderBadge = (status: ProcessingStatus) => {
    switch (status) {
      case "completed":
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40">
            Hoàn tất
          </span>
        );
      case "running":
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40 animate-pulse flex items-center gap-1">
            <RotateCw className="w-2.5 h-2.5 animate-spin" />
            Đang chạy
          </span>
        );
      case "failed":
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/40">
            Thất bại
          </span>
        );
      case "skipped":
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Bỏ qua
          </span>
        );
      case "pending":
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Chờ xử lý
          </span>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <h3 className="font-extrabold text-sm sm:text-base text-[#07164F] dark:text-white">
          Các giai đoạn xử lý dữ liệu
        </h3>
        <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          Quy trình chuẩn hóa RAG Pipeline
        </span>
      </div>

      <div className="relative pl-6 sm:pl-8 space-y-6 pt-2">
        {/* Continuous vertical timeline connector line */}
        <div className="absolute left-[15px] sm:left-[19px] top-4 bottom-4 w-0.5 bg-slate-200 dark:bg-slate-800" />

        {stages.map((stage, index) => {
          const StageIcon = getStageIcon(stage);
          const isCompleted = stage.status === "completed";
          const isRunning = stage.status === "running";
          const isFailed = stage.status === "failed";
          const isExpanded = Boolean(expandedStageIds[stage.id]);
          const hasDetails = Boolean(
            (stage.details && stage.details.length > 0) ||
            stage.metrics ||
            stage.errorMessage
          );

          return (
            <div key={stage.id} className="relative group">
              {/* Timeline Node Icon Circle */}
              <div
                className={`absolute -left-[24px] sm:-left-[28px] top-0 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-xs z-10 ${
                  isCompleted
                    ? "bg-emerald-500 text-white ring-4 ring-emerald-50 dark:ring-emerald-950/60"
                    : isRunning
                    ? "bg-[#0866F5] text-white ring-4 ring-blue-100 dark:ring-blue-950/60 animate-pulse"
                    : isFailed
                    ? "bg-rose-500 text-white ring-4 ring-rose-100 dark:ring-rose-950/60"
                    : "bg-white dark:bg-[#0c1c38] text-slate-400 border-2 border-slate-300 dark:border-slate-700"
                }`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4 stroke-[3]" />
                ) : isRunning ? (
                  <RotateCw className="w-4 h-4 animate-spin" />
                ) : isFailed ? (
                  <AlertTriangle className="w-4 h-4" />
                ) : (
                  <span>{stage.stageNumber}</span>
                )}
              </div>

              {/* Stage Card Content */}
              <div
                className={`p-4 rounded-xl border transition-all ${
                  isRunning
                    ? "bg-blue-50/40 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900/60 shadow-xs"
                    : isFailed
                    ? "bg-rose-50/30 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60"
                    : "bg-slate-50/50 dark:bg-[#0c1c38]/50 border-slate-200/80 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-[#0c1c38]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-1.5 rounded-lg ${
                        isCompleted
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : isRunning
                          ? "bg-blue-100 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300"
                          : isFailed
                          ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                          : "bg-slate-200/60 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      <StageIcon className="w-4 h-4" />
                    </div>

                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white flex items-center gap-2">
                        <span>Giai đoạn {stage.stageNumber}: {stage.name}</span>
                      </h4>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                        {stage.subDescription}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                    {renderBadge(stage.status)}
                    {stage.durationSeconds !== undefined && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {stage.durationSeconds}s
                      </span>
                    )}

                    {hasDetails && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(stage.id)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title={isExpanded ? "Thu gọn chi tiết" : "Xem chi tiết"}
                        aria-label="Toggle stage details"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Failed Error Message Callout */}
                {isFailed && stage.errorMessage && (
                  <div className="mt-3 p-3 rounded-lg bg-rose-100/70 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300 text-xs flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-bold block">Nguyên nhân lỗi:</strong>
                        <p className="text-[11px] mt-0.5 leading-relaxed">{stage.errorMessage}</p>
                      </div>
                    </div>
                    {onRetryStage && (
                      <button
                        type="button"
                        onClick={() => onRetryStage(stage.id)}
                        disabled={isRetrying}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        Thử lại
                      </button>
                    )}
                  </div>
                )}

                {/* Expanded Details / Bullet Points */}
                {isExpanded && stage.details && stage.details.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-800/60 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                    {stage.details.map((detail, dIdx) => (
                      <div key={dIdx} className="flex items-start gap-2 text-[11px] leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0866F5] dark:bg-blue-400 shrink-0 mt-1.5" />
                        <span>{detail}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Expanded Metrics pills */}
                {isExpanded && stage.metrics && (
                  <div className="mt-2.5 flex flex-wrap gap-2 pt-2 border-t border-slate-200/40 dark:border-slate-800/40">
                    {Object.entries(stage.metrics).map(([mKey, mVal]) => (
                      <span
                        key={mKey}
                        className="px-2 py-1 rounded-md bg-white dark:bg-[#071328] border border-slate-200 dark:border-slate-700/80 text-[10px] text-slate-700 dark:text-slate-300 font-medium"
                      >
                        {mKey}: <strong className="text-[#0866F5] dark:text-blue-400 font-bold">{mVal}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
