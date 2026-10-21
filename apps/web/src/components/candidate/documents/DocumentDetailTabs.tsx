"use client";

import React from "react";

export type DetailTabKey = "viewer" | "info" | "toc" | "related";

interface TabItem {
  key: DetailTabKey;
  label: string;
}

const TABS: TabItem[] = [
  { key: "viewer", label: "Xem tài liệu" },
  { key: "info", label: "Thông tin chi tiết" },
  { key: "toc", label: "Mục lục" },
  { key: "related", label: "Tài liệu liên quan" },
];

interface DocumentDetailTabsProps {
  activeTab: DetailTabKey;
  onTabChange: (tab: DetailTabKey) => void;
  hasToc?: boolean;
}

export function DocumentDetailTabs({
  activeTab,
  onTabChange,
  hasToc = true,
}: DocumentDetailTabsProps) {
  return (
    <div className="border-b border-[#E3ECF8] dark:border-[#1E3250] overflow-x-auto scrollbar-none">
      <nav
        aria-label="Document tabs"
        className="flex items-center gap-6 sm:gap-8 min-w-max"
      >
        {TABS.map((tab) => {
          // If no TOC, we can still show it or show empty
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onTabChange(tab.key)}
              className={`relative py-3 text-sm font-medium transition-colors select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] rounded-t-sm ${
                isActive
                  ? "text-[#0866F5] dark:text-[#3B82F6] font-semibold"
                  : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-[#E2E8F0]"
              }`}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#0866F5] dark:bg-[#3B82F6] rounded-full" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
