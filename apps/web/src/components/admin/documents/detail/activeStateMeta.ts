import { PipelineActiveState } from "@/types/documentPipeline";

export interface ActiveStateTone {
  badge: string;
  dot: string;
  banner: string;
  bannerTitle: string;
  ring: string;
}

export const ACTIVE_STATE_TONE: Record<PipelineActiveState["kind"], ActiveStateTone> = {
  running: {
    badge: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/40",
    dot: "bg-blue-500 animate-pulse",
    banner: "border-blue-200 dark:border-blue-900/50 bg-blue-50/70 dark:bg-blue-950/20",
    bannerTitle: "text-blue-700 dark:text-blue-300",
    ring: "bg-blue-500 ring-blue-100 dark:ring-blue-950",
  },
  needs_review: {
    badge: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
    dot: "bg-amber-500",
    banner: "border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20",
    bannerTitle: "text-amber-700 dark:text-amber-300",
    ring: "bg-amber-500 ring-amber-100 dark:ring-amber-950",
  },
  failed: {
    badge: "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40",
    dot: "bg-rose-500",
    banner: "border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20",
    bannerTitle: "text-rose-700 dark:text-rose-300",
    ring: "bg-rose-500 ring-rose-100 dark:ring-rose-950",
  },
};

export function activeStateLabel(state: PipelineActiveState): string {
  switch (state.kind) {
    case "running":
      return `Đang xử lý · ${state.progressPercent}%`;
    case "needs_review":
      return `Cần đối chiếu · ${state.flaggedPages.length} trang`;
    case "failed":
      return `Lỗi · bước ${state.stepName}`;
  }
}
