"use client";

import React from "react";
import Link from "next/link";
import {
  FileText,
  MessageSquare,
  BookOpen,
  CalendarDays,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { OverviewStatItem, academicOverviewStatsMock } from "@/data/academicDashboardMock";

interface DashboardStatCardsProps {
  stats?: OverviewStatItem[];
}

export function DashboardStatCards({
  stats = academicOverviewStatsMock,
}: DashboardStatCardsProps) {
  const getIcon = (iconName: string) => {
    switch (iconName) {
      case "FileText":
        return FileText;
      case "MessageSquare":
        return MessageSquare;
      case "BookOpen":
        return BookOpen;
      case "CalendarDays":
        return CalendarDays;
      default:
        return FileText;
    }
  };

  const getColorStyles = (color: string) => {
    switch (color) {
      case "blue":
        return {
          bg: "bg-blue-50 dark:bg-blue-950/40",
          text: "text-blue-600 dark:text-blue-400",
          border: "border-blue-200 dark:border-blue-900/50",
        };
      case "green":
        return {
          bg: "bg-emerald-50 dark:bg-emerald-950/40",
          text: "text-emerald-600 dark:text-emerald-400",
          border: "border-emerald-200 dark:border-emerald-900/50",
        };
      case "purple":
        return {
          bg: "bg-purple-50 dark:bg-purple-950/40",
          text: "text-purple-600 dark:text-purple-400",
          border: "border-purple-200 dark:border-purple-900/50",
        };
      case "orange":
        return {
          bg: "bg-orange-50 dark:bg-orange-950/40",
          text: "text-orange-600 dark:text-orange-400",
          border: "border-orange-200 dark:border-orange-900/50",
        };
      default:
        return {
          bg: "bg-blue-50 dark:bg-blue-950/40",
          text: "text-blue-600 dark:text-blue-400",
          border: "border-blue-200 dark:border-blue-900/50",
        };
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {stats.map((stat) => {
        const IconComponent = getIcon(stat.iconName);
        const colorStyle = getColorStyles(stat.color);
        const isLongText = typeof stat.value === "string" && stat.value.length > 10;

        return (
          <div
            key={stat.id}
            className="flex flex-col justify-between p-5 bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs hover:shadow-md hover:border-[#0866F5]/40 transition-all duration-200 group"
          >
            <div>
              {/* Top row: Label and Icon */}
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs sm:text-[13px] font-semibold text-[#64748B] dark:text-[#94A3B8] leading-tight">
                  {stat.title}
                </span>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${colorStyle.bg} ${colorStyle.text} ${colorStyle.border} transition-transform group-hover:scale-105`}
                >
                  <IconComponent className="w-5 h-5" />
                </div>
              </div>

              {/* Main Value */}
              <div className="mt-3">
                {isLongText ? (
                  <h3 className="text-base sm:text-[17px] font-bold text-[#07164F] dark:text-white leading-snug line-clamp-2">
                    {stat.value}
                  </h3>
                ) : (
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-extrabold text-[#07164F] dark:text-white tracking-tight">
                      {stat.value}
                    </span>
                    {stat.trend && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                        <TrendingUp className="w-3 h-3" />
                        {stat.trend}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Supporting Subtext */}
              <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed line-clamp-1">
                {stat.subtext}
              </p>
            </div>

            {/* Bottom: Action Link */}
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
              <Link
                href={stat.actionHref}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:text-[#0756B5] dark:hover:text-blue-300 transition-colors group/link"
              >
                <span>{stat.actionText}</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover/link:translate-x-0.5" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );
}
