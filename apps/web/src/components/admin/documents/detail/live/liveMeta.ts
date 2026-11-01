import type { JobStatus, PageStatus } from "@/lib/ingestion";
import { JOB_STATUS_LABELS, PAGE_STATUS_LABELS } from "@/lib/ingestion";

/** Badge tones of the live pipeline tabs (same palette as pipelineMeta.ts). */
export const TONE = {
  success: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40",
  warning: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
  info: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40",
  danger: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40",
  neutral: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  violet: "bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-300 border-violet-200 dark:border-violet-800/40",
};

export const BADGE = "inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap";

export const JOB_STATUS_META: Record<JobStatus, { label: string; tone: string }> = {
  queued: { label: JOB_STATUS_LABELS.queued, tone: TONE.neutral },
  running: { label: JOB_STATUS_LABELS.running, tone: TONE.info },
  succeeded: { label: JOB_STATUS_LABELS.succeeded, tone: TONE.success },
  failed: { label: JOB_STATUS_LABELS.failed, tone: TONE.danger },
  cancelled: { label: JOB_STATUS_LABELS.cancelled, tone: TONE.warning },
};

export const PAGE_STATUS_META: Record<PageStatus, { label: string; tone: string }> = {
  extracted: { label: PAGE_STATUS_LABELS.extracted, tone: TONE.success },
  needs_vlm: { label: PAGE_STATUS_LABELS.needs_vlm, tone: TONE.violet },
  skipped: { label: PAGE_STATUS_LABELS.skipped, tone: TONE.neutral },
  failed: { label: PAGE_STATUS_LABELS.failed, tone: TONE.danger },
};

export const LOG_TONE: Record<string, string> = {
  INFO: TONE.info,
  SUCCESS: TONE.success,
  WARNING: TONE.warning,
  ERROR: TONE.danger,
};
