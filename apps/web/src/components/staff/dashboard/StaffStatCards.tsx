"use client";

import React from "react";
import {
  FileText,
  Clock,
  MessageSquare,
  Users,
  GraduationCap,
  TrendingUp,
} from "lucide-react";
import { STAFF_STATS, StaffStatItem } from "@/data/staffMockData";
import { cn } from "@/lib/utils";

const iconMap = {
  file: FileText,
  clock: Clock,
  chat: MessageSquare,
  users: Users,
  graduation: GraduationCap,
};

const colorSchemeMap = {
  blue: {
    bg: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border-blue-100 dark:border-blue-900/50",
  },
  orange: {
    bg: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 border-amber-100 dark:border-amber-900/50",
  },
  emerald: {
    bg: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/50",
  },
  purple: {
    bg: "bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400 border-purple-100 dark:border-purple-900/50",
  },
  violet: {
    bg: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/50",
  },
};

export function StaffStatCards() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
      {STAFF_STATS.map((item: StaffStatItem) => {
        const IconComponent = iconMap[item.icon] || FileText;
        const colorStyle = colorSchemeMap[item.colorScheme];

        return (
          <div
            key={item.id}
            className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-4 shadow-xs flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all group"
          >
            {/* Top row: Icon + Title */}
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-transform group-hover:scale-105",
                  colorStyle.bg
                )}
              >
                <IconComponent className="w-4 h-4 stroke-[2]" />
              </div>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 line-clamp-1">
                {item.title}
              </span>
            </div>

            {/* Middle row: Big Number + Trend Badge */}
            <div className="flex items-baseline justify-between mt-3 mb-2">
              <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {item.value}
              </span>
              <div
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border",
                  item.trendType === "warning"
                    ? "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/60"
                    : "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-900/60"
                )}
              >
                <TrendingUp className="w-3 h-3 stroke-[2.5]" />
                <span>{item.trendText}</span>
              </div>
            </div>

            {/* Bottom subtitle */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 text-[11px] text-slate-400 truncate">
              {item.subtitle}
            </div>
          </div>
        );
      })}
    </div>
  );
}
