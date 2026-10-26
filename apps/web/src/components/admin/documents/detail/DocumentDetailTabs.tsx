"use client";

import React from "react";
import {
  Layers,
  Activity,
  FileText,
  Boxes,
  Quote,
  Terminal,
  Sliders,
} from "lucide-react";

export type DocumentDetailTabKey =
  | "overview"
  | "processing"
  | "extracted"
  | "chunks"
  | "citations"
  | "logs"
  | "config";

interface DocumentDetailTabsProps {
  activeTab: DocumentDetailTabKey;
  onTabChange: (tab: DocumentDetailTabKey) => void;
  chunkCount?: number;
  logCount?: number;
  isProcessing?: boolean;
}

export function DocumentDetailTabs({
  activeTab,
  onTabChange,
  chunkCount = 386,
  logCount = 6,
  isProcessing = false,
}: DocumentDetailTabsProps) {
  const tabs: {
    key: DocumentDetailTabKey;
    label: string;
    icon: React.ElementType;
    badge?: string | number;
    highlightBadge?: boolean;
  }[] = [
    {
      key: "overview",
      label: "Tổng quan",
      icon: Layers,
    },
    {
      key: "processing",
      label: "Tiến trình xử lý",
      icon: Activity,
      badge: isProcessing ? "Đang chạy" : undefined,
      highlightBadge: isProcessing,
    },
    {
      key: "extracted",
      label: "Nội dung trích xuất",
      icon: FileText,
    },
    {
      key: "chunks",
      label: "Các chunk",
      icon: Boxes,
      badge: chunkCount > 0 ? chunkCount : undefined,
    },
    {
      key: "citations",
      label: "Trích dẫn",
      icon: Quote,
    },
    {
      key: "logs",
      label: "Nhật ký xử lý",
      icon: Terminal,
      badge: logCount > 0 ? logCount : undefined,
    },
    {
      key: "config",
      label: "Cấu hình RAG",
      icon: Sliders,
    },
  ];

  return (
    <div className="border-b border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] rounded-xl px-2 sm:px-4 shadow-2xs">
      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto scrollbar-none py-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`relative flex items-center gap-2 py-3 px-3 sm:px-4 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? "text-[#0866F5] dark:text-[#238BFF] bg-blue-50/80 dark:bg-blue-950/40"
                  : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/40"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  isActive
                    ? "text-[#0866F5] dark:text-[#238BFF]"
                    : "text-slate-400 group-hover:text-slate-600 dark:text-slate-500"
                }`}
              />
              <span>{tab.label}</span>

              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold leading-tight ${
                    tab.highlightBadge
                      ? "bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-400 animate-pulse"
                      : isActive
                      ? "bg-blue-200/70 text-[#0866F5] dark:bg-blue-900/60 dark:text-blue-200"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {tab.badge}
                </span>
              )}

              {/* Active Blue Bottom Underline Indicator */}
              {isActive && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-[#0866F5] dark:bg-[#238BFF] rounded-t-full shadow-xs" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
