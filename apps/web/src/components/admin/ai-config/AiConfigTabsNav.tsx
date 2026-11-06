"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cpu, Layers, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export function AiConfigTabsNav() {
  const pathname = usePathname();

  const tabs = [
    {
      label: "Mô hình & tham số",
      href: "/admin/ai-config/models",
      icon: Cpu,
      isActive:
        pathname === "/admin/ai-config/models" ||
        pathname === "/admin/ai-config" ||
        pathname === "/admin/ai-config/",
    },
    {
      label: "Nguồn chuyên tư vấn",
      href: "/admin/ai-config/sources",
      icon: Layers,
      isActive:
        pathname === "/admin/ai-config/sources" ||
        pathname?.startsWith("/admin/ai-config/thresholds"),
    },
    {
      label: "Prompt & hướng dẫn",
      href: "/admin/ai-config/prompts",
      icon: Sparkles,
      isActive: pathname === "/admin/ai-config/prompts",
    },
  ];

  return (
    <div className="flex items-center gap-1 border-b border-[#E3ECF8] dark:border-[#253B5B] pb-px overflow-x-auto no-scrollbar">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all border-b-2 whitespace-nowrap",
              tab.isActive
                ? "border-[#0866F5] text-[#0866F5] bg-white dark:bg-[#0B1930] shadow-[0_-1px_3px_rgba(0,0,0,0.02)]"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-[#142640]/40"
            )}
          >
            <Icon
              className={cn(
                "w-4 h-4",
                tab.isActive
                  ? "text-[#0866F5]"
                  : "text-slate-400 dark:text-slate-500"
              )}
            />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

