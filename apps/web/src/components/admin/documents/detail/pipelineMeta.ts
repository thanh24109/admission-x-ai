import { PipelineLogLevel, PipelineRunStatus, PipelineStageStatus } from "@/types/documentPipeline";

const TONE = {
  success: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40",
  warning: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
  info: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40",
  danger: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40",
  neutral: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
};

export const RUN_STATUS_META: Record<PipelineRunStatus, { label: string; tone: string }> = {
  completed: { label: "Hoàn tất", tone: TONE.success },
  completed_with_warnings: { label: "Hoàn tất · cảnh báo", tone: TONE.success },
  running: { label: "Đang chạy", tone: TONE.info },
  needs_review: { label: "Tạm dừng · cần đối chiếu", tone: TONE.warning },
  failed: { label: "Lỗi", tone: TONE.danger },
  superseded: { label: "Thay thế", tone: TONE.neutral },
};

export const STAGE_STATUS_META: Record<
  PipelineStageStatus,
  { label: string; tone: string; dot: string; bar: string }
> = {
  done: { label: "Hoàn tất", tone: TONE.success, dot: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400", bar: "bg-emerald-200 dark:bg-emerald-800" },
  warning: { label: "Hoàn tất · cảnh báo", tone: TONE.warning, dot: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400", bar: "bg-amber-400" },
  running: { label: "Đang chạy", tone: TONE.info, dot: "bg-blue-500 text-white", bar: "bg-blue-500" },
  paused: { label: "Tạm dừng", tone: TONE.warning, dot: "bg-amber-500 text-white", bar: "bg-amber-400" },
  failed: { label: "Lỗi", tone: TONE.danger, dot: "bg-rose-600 text-white", bar: "bg-rose-500" },
  pending: { label: "Chưa chạy", tone: TONE.neutral, dot: "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500", bar: "bg-slate-200 dark:bg-slate-700" },
};

export const LOG_LEVEL_TONE: Record<PipelineLogLevel, string> = {
  INFO: TONE.info,
  SUCCESS: TONE.success,
  WARNING: TONE.warning,
  ERROR: TONE.danger,
};

export const LOG_LEVELS: PipelineLogLevel[] = ["INFO", "SUCCESS", "WARNING", "ERROR"];
