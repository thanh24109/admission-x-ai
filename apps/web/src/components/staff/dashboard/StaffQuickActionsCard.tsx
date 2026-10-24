"use client";

import React from "react";
import Link from "next/link";
import {
  Upload,
  FileCheck,
  GraduationCap,
  MessageSquare,
  BarChart3,
  SlidersHorizontal,
} from "lucide-react";
import { QUICK_ACTIONS, StaffQuickAction } from "@/data/staffMockData";
import { cn } from "@/lib/utils";

const iconMap = {
  upload: Upload,
  review: FileCheck,
  program: GraduationCap,
  question: MessageSquare,
  stats: BarChart3,
  ai_settings: SlidersHorizontal,
};

const iconColorMap = {
  upload: "text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400",
  review: "text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400",
  program: "text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400",
  question: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400",
  stats: "text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400",
  ai_settings: "text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400",
};

export function StaffQuickActionsCard() {
  return (
    <div className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      {/* Header */}
      <div className="mb-3.5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Thao tác nhanh
        </h2>
      </div>

      {/* Grid of 6 Action Tiles */}
      <div className="grid grid-cols-2 gap-2.5">
        {QUICK_ACTIONS.map((action: StaffQuickAction) => {
          const IconComp = iconMap[action.icon] || Upload;
          const colorClass = iconColorMap[action.icon];

          return (
            <Link
              key={action.id}
              href={action.href}
              className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:border-slate-200 dark:hover:border-slate-700 transition-all group"
            >
              <div
                className={cn(
                  "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border border-transparent group-hover:scale-105 transition-transform",
                  colorClass
                )}
              >
                <IconComp className="w-4 h-4 stroke-[2]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight truncate group-hover:text-[#0866D9] transition-colors">
                  {action.title}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {action.description}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
