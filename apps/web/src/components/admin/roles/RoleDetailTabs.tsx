"use client";

import React from "react";
import { cn } from "@/lib/utils";

export type RoleDetailTabKey = "permissions" | "users" | "audit";

interface RoleDetailTabsProps {
  activeTab: RoleDetailTabKey;
  onTabChange: (tab: RoleDetailTabKey) => void;
  userCount: number;
}

export function RoleDetailTabs({
  activeTab,
  onTabChange,
  userCount,
}: RoleDetailTabsProps) {
  const tabs = [
    { key: "permissions" as const, label: "Quyền chức năng" },
    {
      key: "users" as const,
      label: `Danh sách người dùng (${userCount.toLocaleString("vi-VN")})`,
    },
    { key: "audit" as const, label: "Nhật ký thay đổi" },
  ];

  return (
    <div className="border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-6 text-xs">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={cn(
              "py-3 font-semibold transition-all relative",
              isActive
                ? "text-[#0866D9] dark:text-blue-400"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            )}
          >
            <span>{tab.label}</span>
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0866D9] dark:bg-blue-400 rounded-full" />
            )}
          </button>
        );
      })}
    </div>
  );
}
