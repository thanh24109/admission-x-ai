"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, FileText, Check, MessageCircle, UploadCloud } from "lucide-react";
import { RECENT_ACTIVITIES, StaffActivity } from "@/data/staffMockData";
import { cn } from "@/lib/utils";

const typeIconMap = {
  update: FileText,
  approve: Check,
  answer: MessageCircle,
  upload: UploadCloud,
};

const iconColorMap = {
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border-rose-200/60 dark:border-rose-900/50",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-200/60 dark:border-emerald-900/50",
  blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border-blue-200/60 dark:border-blue-900/50",
  sky: "bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400 border-sky-200/60 dark:border-sky-900/50",
};

export function StaffRecentActivitiesCard() {
  return (
    <div className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs">
      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Hoạt động gần đây
        </h2>
        <Link
          href="/staff/logs"
          className="text-xs font-semibold text-[#0866D9] dark:text-blue-400 hover:underline inline-flex items-center gap-1 group"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* 4 Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {RECENT_ACTIVITIES.map((act: StaffActivity) => {
          const IconComp = typeIconMap[act.type] || FileText;
          const colorClasses = iconColorMap[act.color];

          return (
            <div
              key={act.id}
              className="flex items-start gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 bg-slate-50/40 dark:bg-slate-900/30 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center shrink-0 border mt-0.5",
                  colorClasses
                )}
              >
                <IconComp className="w-4 h-4 stroke-[2]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-slate-900 dark:text-white leading-tight">
                  <span className="font-semibold">{act.actor}</span>{" "}
                  <span className="text-slate-500 dark:text-slate-400">{act.action}</span>
                </div>
                <div className="text-[11px] font-medium text-[#0866D9] dark:text-blue-400 truncate mt-1">
                  {act.target}
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {act.timestamp}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
