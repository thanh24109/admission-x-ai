"use client";

import React from "react";
import { Ban, ListChecks, RotateCw, ScrollText, Settings2, Undo2, XCircle } from "lucide-react";
import { DocumentDetailTab, PipelineActiveState } from "@/types/documentPipeline";

interface StateHeaderActionsProps {
  state: PipelineActiveState;
  onNavigateTab: (tab: DocumentDetailTab) => void;
}

const SECONDARY =
  "inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";
const DANGER =
  "inline-flex items-center gap-2 h-10 px-3.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed";
const PRIMARY =
  "inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer";

/** Header actions while a run is going, paused for review or failed. */
export function StateHeaderActions({ state, onNavigateTab }: StateHeaderActionsProps) {
  switch (state.kind) {
    case "running":
      return (
        <>
          <button type="button" onClick={() => onNavigateTab("processing")} className={SECONDARY}>
            <ScrollText className="w-4 h-4" />
            Xem nhật ký trực tiếp
          </button>
          <button type="button" disabled title="Cần API pipeline" className={DANGER}>
            <XCircle className="w-4 h-4" />
            Huỷ job
          </button>
        </>
      );
    case "needs_review":
      return (
        <>
          <button type="button" disabled title="Cần API pipeline" className={DANGER}>
            <Ban className="w-4 h-4" />
            Từ chối tài liệu
          </button>
          <button type="button" onClick={() => onNavigateTab("extracted")} className={PRIMARY}>
            <ListChecks className="w-4 h-4" />
            Đối chiếu {state.flaggedPages.length} trang
          </button>
        </>
      );
    case "failed":
      return (
        <>
          <button type="button" onClick={() => onNavigateTab("config")} className={SECONDARY}>
            <Settings2 className="w-4 h-4" />
            Sửa cấu hình
          </button>
          <button type="button" disabled title="Cần API pipeline" className={DANGER}>
            <Undo2 className="w-4 h-4" />
            Huỷ &amp; về Nháp
          </button>
          <button type="button" onClick={() => onNavigateTab("processing")} className={PRIMARY}>
            <RotateCw className="w-4 h-4" />
            Chạy lại từ bước lỗi
          </button>
        </>
      );
  }
}
