"use client";

import React from "react";
import { KnowledgeStatsData } from "@/types/knowledgeDocument";
import { cn } from "@/lib/utils";

interface KnowledgeStatusTabsProps {
  /** "all" or a document processing status. */
  value: string;
  stats: KnowledgeStatsData;
  onChange: (status: string) => void;
}

/** Status filter of the documents table, with the number of documents per status. */
export function KnowledgeStatusTabs({ value, stats, onChange }: KnowledgeStatusTabsProps) {
  const queued = stats.pending - stats.processing;
  // "Chờ duyệt" and "Ngừng sử dụng" exist only for sample documents (stats.review/retired).
  const tabs = [
    { id: "all", label: "Tất cả", count: stats.total },
    { id: "indexed", label: "Đã index", count: stats.indexed },
    { id: "processing", label: "Đang xử lý", count: stats.processing },
    ...(stats.review === undefined || queued > 0 ? [{ id: "pending", label: "Chờ xử lý", count: queued }] : []),
    ...(stats.review !== undefined ? [{ id: "review", label: "Chờ duyệt", count: stats.review }] : []),
    { id: "failed", label: "Lỗi", count: stats.failed },
    ...(stats.retired !== undefined ? [{ id: "retired", label: "Ngừng sử dụng", count: stats.retired }] : []),
  ];

  return (
    <div
      role="tablist"
      aria-label="Lọc theo trạng thái"
      className="flex items-center gap-1 px-4 pt-2 border-b border-[#E3ECF8] dark:border-[#1E3250] overflow-x-auto no-scrollbar"
    >
      {tabs.map((tab) => {
        const isActive = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative flex items-center gap-1.5 h-11 px-3.5 text-xs sm:text-sm whitespace-nowrap transition-colors cursor-pointer",
              isActive
                ? "text-[#0866F5] dark:text-[#238BFF] font-semibold"
                : "text-[#64748B] dark:text-[#94A3B8] font-medium hover:text-[#07164F] dark:hover:text-white"
            )}
          >
            {tab.label}
            <span
              className={cn(
                "px-1.5 py-px rounded-full text-[11px] font-semibold",
                isActive
                  ? "bg-blue-50 dark:bg-blue-950/50 text-[#0866F5] dark:text-blue-300"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
              )}
            >
              {tab.count.toLocaleString("vi-VN")}
            </span>
            {isActive && (
              <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-t-full bg-[#0866F5] dark:bg-[#238BFF]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
