"use client";

import React from "react";
import { Activity, Boxes, ClipboardCheck, FileText, Layers, Sliders } from "lucide-react";
import { DocumentDetailTab } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";

export type DocumentDetailTabKey = DocumentDetailTab;

export const DOCUMENT_DETAIL_TABS: DocumentDetailTabKey[] = [
  "overview",
  "processing",
  "extracted",
  "review",
  "chunks",
  "config",
];

/** Tabs of older links (?tab=logs, ?tab=citations) now live inside another tab. */
const TAB_ALIASES: Record<string, DocumentDetailTabKey> = { logs: "processing", citations: "chunks" };

export function resolveDocumentTab(value: string | null | undefined): DocumentDetailTabKey | null {
  if (!value) return null;
  if ((DOCUMENT_DETAIL_TABS as string[]).includes(value)) return value as DocumentDetailTabKey;
  return TAB_ALIASES[value] ?? null;
}

export interface DocumentTabBadge {
  label: string;
  tone: "neutral" | "warning" | "info";
}

interface DocumentDetailTabsProps {
  activeTab: DocumentDetailTabKey;
  onTabChange: (tab: DocumentDetailTabKey) => void;
  badges?: Partial<Record<DocumentDetailTabKey, DocumentTabBadge>>;
  /** Overrides a tab label, e.g. "Nội dung trích xuất · đối chiếu" while a review is pending. */
  labels?: Partial<Record<DocumentDetailTabKey, string>>;
}

const TAB_META: Record<DocumentDetailTabKey, { label: string; icon: React.ElementType }> = {
  overview: { label: "Tổng quan", icon: Layers },
  processing: { label: "Xử lý & Nhật ký", icon: Activity },
  extracted: { label: "Nội dung trích xuất", icon: FileText },
  review: { label: "Duyệt & đưa vào kho", icon: ClipboardCheck },
  chunks: { label: "Chunk & Kiểm thử", icon: Boxes },
  config: { label: "Cấu hình pipeline", icon: Sliders },
};

const BADGE_TONE: Record<DocumentTabBadge["tone"], string> = {
  neutral: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  warning: "bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-400",
  info: "bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300",
};

export function DocumentDetailTabs({ activeTab, onTabChange, badges = {}, labels = {} }: DocumentDetailTabsProps) {
  return (
    <nav
      aria-label="Các phần của tài liệu"
      className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-xl px-2 sm:px-4 shadow-2xs"
    >
      <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-1">
        {DOCUMENT_DETAIL_TABS.map((key) => {
          const { icon: Icon, label } = TAB_META[key];
          const isActive = activeTab === key;
          const badge = badges[key];
          return (
            <button
              key={key}
              type="button"
              onClick={() => onTabChange(key)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-2 py-3 px-3 sm:px-4 text-xs font-semibold rounded-lg whitespace-nowrap transition-all cursor-pointer",
                isActive
                  ? "text-[#0866F5] dark:text-[#238BFF] bg-blue-50/80 dark:bg-blue-950/40"
                  : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/40"
              )}
            >
              <Icon className={cn("w-4 h-4", isActive ? "text-[#0866F5] dark:text-[#238BFF]" : "text-slate-400 dark:text-slate-500")} />
              {labels[key] ?? label}
              {badge && (
                <span className={cn("text-[10px] px-1.5 py-px rounded-full font-bold leading-tight", BADGE_TONE[badge.tone])}>
                  {badge.label}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-t-full bg-[#0866F5] dark:bg-[#238BFF]" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
