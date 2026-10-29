"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, Download, Info, ListFilter, RotateCw, X } from "lucide-react";
import { DocumentPipelineDetails, PipelineLogLevel, PipelineRun } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "./detailStyles";
import { LOG_LEVEL_TONE, LOG_LEVELS, RUN_STATUS_META, STAGE_STATUS_META } from "./pipelineMeta";
import { PipelineUnavailable } from "./PipelineUnavailable";
import { DocumentRunningView } from "./DocumentRunningView";
import { DocumentFailureView } from "./DocumentFailureView";

interface DocumentProcessingTabProps {
  pipeline: DocumentPipelineDetails | null;
}

function downloadLogs(run: PipelineRun) {
  const lines = run.logs.map((log) => JSON.stringify({ job_id: run.jobId, ...log })).join("\n");
  const url = URL.createObjectURL(new Blob([lines], { type: "application/x-ndjson" }));
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `${run.jobId}.jsonl`;
  window.document.body.appendChild(link);
  link.click();
  window.document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function RunStages({ run, onShowStageLogs }: { run: PipelineRun; onShowStageLogs: (stage: string) => void }) {
  if (run.stages.length === 0) {
    return <p className={`${DETAIL_MUTED} py-6 text-center`}>Lần chạy cũ chỉ còn lưu tóm tắt: {run.summary}.</p>;
  }
  const totalSeconds = run.stages.reduce((sum, stage) => sum + stage.durationSeconds, 0);
  const longest = run.stages.reduce((max, stage) => (stage.durationSeconds > max.durationSeconds ? stage : max));
  const longestShare = totalSeconds > 0 ? Math.round((longest.durationSeconds / totalSeconds) * 100) : 0;

  return (
    <>
      <div aria-hidden="true" className="flex h-2.5 gap-0.5 rounded-full overflow-hidden">
        {run.stages.map((stage) => (
          <span
            key={stage.id}
            className={STAGE_STATUS_META[stage.status].bar}
            style={{ flexGrow: Math.max(stage.durationSeconds, 3) }}
          />
        ))}
      </div>
      {totalSeconds > 0 && (
        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          Thanh trên thể hiện tỉ lệ thời gian của từng giai đoạn — {longest.name} chiếm {longestShare}%.
        </p>
      )}

      <ol className="space-y-0">
        {run.stages.map((stage, index) => {
          const meta = STAGE_STATUS_META[stage.status];
          const isLast = index === run.stages.length - 1;
          return (
            <li key={stage.id} className="flex gap-3.5">
              <div className="flex flex-col items-center">
                <span className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0", meta.dot)}>
                  {index + 1}
                </span>
                {!isLast && <span aria-hidden="true" className="flex-1 w-px bg-slate-200 dark:bg-slate-700 my-1" />}
              </div>
              <div className={cn("min-w-0 flex-1 space-y-1.5", !isLast && "pb-5")}>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="text-sm font-semibold text-[#07164F] dark:text-white">{stage.name}</span>
                  <span className={cn("px-2 py-px rounded-full border text-[11px] font-semibold", meta.tone)}>{meta.label}</span>
                  {stage.startedAt && (
                    <span className="text-[11px] font-mono text-[#94A3B8]">
                      {stage.startedAt}
                      {stage.duration && ` · ${stage.duration}`}
                    </span>
                  )}
                </div>
                <p className={DETAIL_MUTED}>{stage.description}</p>
                {stage.result && <p className="text-xs text-slate-700 dark:text-slate-300">{stage.result}</p>}
                {stage.warning && (
                  <p className="flex items-start gap-1.5 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                    {stage.warning}
                  </p>
                )}
                {stage.error && (
                  <div className="px-3 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-xs space-y-0.5">
                    <p className="flex items-center gap-1.5 font-semibold text-rose-600 dark:text-rose-400">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span className="font-mono">{stage.error.code}</span> · {stage.error.message}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">Gợi ý: {stage.error.hint}</p>
                  </div>
                )}
                {stage.status !== "pending" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled
                      title="Cần API pipeline"
                      className={`${DETAIL_SECONDARY_BUTTON} h-8`}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      Chạy lại từ bước này
                    </button>
                    <button type="button" onClick={() => onShowStageLogs(stage.name)} className={`${DETAIL_SECONDARY_BUTTON} h-8`}>
                      <ListFilter className="w-3.5 h-3.5" />
                      Xem nhật ký bước
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** Log stages are short names ("Trích xuất") while stages have long ones ("Trích xuất nội dung"). */
function matchesStage(logStage: string, stageName: string): boolean {
  return stageName.toLowerCase().startsWith(logStage.toLowerCase().split(" ")[0]);
}

export function DocumentProcessingTab({ pipeline }: DocumentProcessingTabProps) {
  const [runNumber, setRunNumber] = useState(pipeline?.runs[0]?.number ?? 0);
  const [level, setLevel] = useState<PipelineLogLevel | "all">("all");
  const [stageFilter, setStageFilter] = useState<string | null>(null);

  const run = pipeline?.runs.find((item) => item.number === runNumber) ?? pipeline?.runs[0];
  const logs = useMemo(
    () =>
      (run?.logs ?? []).filter(
        (log) =>
          (level === "all" || log.level === level) &&
          (!stageFilter || matchesStage(log.stage, stageFilter))
      ),
    [run, level, stageFilter]
  );

  if (pipeline?.active?.kind === "running") {
    return <DocumentRunningView state={pipeline.active} />;
  }
  if (pipeline?.active?.kind === "failed") {
    return <DocumentFailureView state={pipeline.active} />;
  }
  if (pipeline?.active?.kind === "needs_review") {
    return (
      <PipelineUnavailable
        title="Lần chạy đang tạm dừng chờ đối chiếu"
        description={`Pipeline dừng sau bước Hậu kiểm vì ${pipeline.active.flaggedPages.length} trang dưới ngưỡng ${pipeline.active.threshold}%. Mở tab “Nội dung trích xuất · đối chiếu” để xác nhận từng trang và tiếp tục.`}
      />
    );
  }
  if (!pipeline || !run) {
    return <PipelineUnavailable title="Chưa có lần chạy pipeline nào" />;
  }

  const runMeta = RUN_STATUS_META[run.status];
  const showStageLogs = (stage: string) => {
    setStageFilter(stage);
    setLevel("all");
    window.document.getElementById("pipeline-logs")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const selectRun = (number: number) => {
    setRunNumber(number);
    setStageFilter(null);
    setLevel("all");
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4 min-w-0`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className={DETAIL_CARD_TITLE}>Lần chạy #{run.number}</h2>
              <p className={DETAIL_MUTED}>
                {run.startedAt}
                {run.finishedAt && ` → ${run.finishedAt.split(" ")[1]}`}
                {run.duration && ` · ${run.duration}`} · kích hoạt bởi {run.triggeredBy} · cấu hình {run.configVersion}
              </p>
            </div>
            <span className={cn("px-2.5 py-0.5 rounded-full border text-xs font-semibold", runMeta.tone)}>{runMeta.label}</span>
          </div>
          <RunStages run={run} onShowStageLogs={showStageLogs} />
        </section>

        <div className="space-y-6">
          <section className={`${DETAIL_CARD} p-5 space-y-2.5`}>
            <h2 className={`${DETAIL_CARD_TITLE} mb-1`}>Các lần chạy</h2>
            {pipeline.runs.map((item) => {
              const meta = RUN_STATUS_META[item.status];
              const isSelected = item.number === run.number;
              return (
                <button
                  key={item.number}
                  type="button"
                  onClick={() => selectRun(item.number)}
                  aria-pressed={isSelected}
                  className={cn(
                    "w-full text-left p-3 rounded-xl border transition-colors cursor-pointer space-y-1",
                    isSelected
                      ? "border-[#0866F5] ring-1 ring-[#0866F5] bg-[#F0F5FD] dark:bg-blue-950/30"
                      : "border-[#E3ECF8] dark:border-[#1E3250] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  )}
                >
                  <span className="flex items-center gap-2 text-sm font-semibold text-[#07164F] dark:text-white">
                    #{item.number}
                    <span className={cn("px-2 py-px rounded-full border text-[11px] font-semibold", meta.tone)}>{meta.label}</span>
                  </span>
                  <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">{item.summary}</span>
                </button>
              );
            })}
          </section>

          <section className="p-5 rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-950/20 space-y-1.5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#07164F] dark:text-white">
              <Info className="w-4 h-4 text-[#0866F5]" />
              Khi một bước lỗi
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Bước lỗi hiện màu đỏ kèm mã lỗi, nguyên nhân và gợi ý xử lý. Có thể{" "}
              <strong className="font-semibold">chạy lại từ bước lỗi</strong> mà không lặp lại các bước đã xong; vector của
              phiên bản trước vẫn phục vụ cho đến khi lần chạy mới hoàn tất.
            </p>
          </section>
        </div>
      </div>

      <section id="pipeline-logs" className={`${DETAIL_CARD} overflow-hidden scroll-mt-24`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="space-y-0.5">
            <h2 className={DETAIL_CARD_TITLE}>Nhật ký lần chạy #{run.number}</h2>
            <p className={DETAIL_MUTED}>
              job_id: <span className="font-mono">{run.jobId}</span> · {run.logs.length} sự kiện
            </p>
          </div>
          <div role="group" aria-label="Lọc mức độ" className="flex flex-wrap items-center gap-1.5">
            {stageFilter && (
              <button
                type="button"
                onClick={() => setStageFilter(null)}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 text-xs font-semibold cursor-pointer"
              >
                {stageFilter}
                <X className="w-3.5 h-3.5" aria-label="Bỏ lọc giai đoạn" />
              </button>
            )}
            {(["all", ...LOG_LEVELS] as const).map((item) => {
              const count = item === "all" ? run.logs.length : run.logs.filter((log) => log.level === item).length;
              const isActive = level === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLevel(item)}
                  aria-pressed={isActive}
                  className={cn(
                    "h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer",
                    isActive
                      ? "bg-[#07164F] dark:bg-white text-white dark:text-[#07164F]"
                      : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  {item === "all" ? "Tất cả" : item} {count}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => downloadLogs(run)}
              disabled={run.logs.length === 0}
              className={`${DETAIL_SECONDARY_BUTTON} h-8`}
            >
              <Download className="w-3.5 h-3.5" />
              Tải .jsonl
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="bg-slate-50/70 dark:bg-[#071328]/60 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                <th className="py-3 px-5 w-24">Thời gian</th>
                <th className="py-3 px-3 w-36">Giai đoạn</th>
                <th className="py-3 px-3 w-28">Mức độ</th>
                <th className="py-3 px-5">Thông điệp</th>
              </tr>
            </thead>
            <tbody>
              {logs.length > 0 ? (
                logs.map((log, index) => (
                  <tr key={`${log.time}-${index}`} className="border-t border-[#E3ECF8]/70 dark:border-[#1E3250]/70">
                    <td className="py-2.5 px-5 font-mono text-[#64748B] dark:text-[#94A3B8]">{log.time}</td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{log.stage}</td>
                    <td className="py-2.5 px-3">
                      <span className={cn("px-2 py-px rounded-full border text-[10px] font-bold", LOG_LEVEL_TONE[log.level])}>
                        {log.level}
                      </span>
                    </td>
                    <td className="py-2.5 px-5 text-slate-700 dark:text-slate-200">{log.message}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-[#64748B] dark:text-[#94A3B8]">
                    {run.logs.length === 0 ? "Lần chạy này không còn lưu nhật ký." : "Không có sự kiện nào khớp bộ lọc."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
