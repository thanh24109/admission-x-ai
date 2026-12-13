"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageSquare,
  Clock,
  FileText,
  HelpCircle,
  Bell,
  Headphones,
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CandidateSidebarProps {
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
  /** Desktop only: icons without labels (the mobile drawer is always full). */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

interface NavItem {
  id: string;
  title: string;
  href: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { id: "dashboard", title: "Tổng quan", href: "/candidate/dashboard", icon: Home },
  { id: "chat", title: "Chat AI học vụ", href: "/candidate", icon: MessageSquare },
  { id: "conversations", title: "Lịch sử hội thoại", href: "/candidate/conversations", icon: Clock },
  { id: "documents", title: "Thư viện tài liệu", href: "/candidate/documents", icon: FileText },
  { id: "suggestions", title: "Câu hỏi gợi ý", href: "/candidate#suggestions", icon: HelpCircle },
  { id: "news", title: "Thông báo", href: "/candidate/notifications", icon: Bell },
  { id: "support", title: "Yêu cầu hỗ trợ", href: "/candidate/support", icon: Headphones },
  { id: "settings", title: "Cài đặt", href: "/candidate/profile", icon: Settings },
];

export function CandidateSidebar({
  isOpenOnMobile = false,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
  className,
}: CandidateSidebarProps) {
  // Labels hide only on desktop; the mobile drawer always shows them.
  const label = collapsed ? "lg:hidden" : "";
  const pathname = usePathname();

  const isItemActive = (id: string, href: string) => {
    if (id === "chat") {
      return pathname === "/candidate" || pathname === "/candidate/chat";
    }
    if (id === "dashboard") {
      return pathname === "/candidate/dashboard";
    }
    return pathname.startsWith(href);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenOnMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 flex flex-col w-[260px] bg-white dark:bg-[#0A1730] border-r border-[#E3ECF8] dark:border-[#1E3250] transition-[transform,width] duration-300 ease-in-out lg:translate-x-0 select-none",
          collapsed && "lg:w-[72px]",
          isOpenOnMobile ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0",
          className
        )}
      >
        {/* 1. Header / Logo Branding */}
        <div
          className={cn(
            "flex items-center justify-between px-5 py-4 border-b border-[#E3ECF8] dark:border-[#1E3250]",
            collapsed && "lg:justify-center lg:px-0"
          )}
        >
          <Link href="/candidate" className="flex items-center gap-3 group" title={collapsed ? "Trường Đại học Điện lực" : undefined}>
            <div className="relative w-9 h-9 shrink-0">
              <Image
                src="/asset/logo-dark.svg"
                alt="Logo Đại học Điện lực"
                width={36}
                height={36}
                className="object-contain block dark:hidden"
                priority
              />
              <Image
                src="/asset/logo-light.svg"
                alt="Logo Đại học Điện lực"
                width={36}
                height={36}
                className="object-contain hidden dark:block"
                priority
              />
            </div>
            <div className={cn("flex flex-col whitespace-nowrap", label)}>
              <span className="text-[12px] font-bold text-[#07164F] dark:text-white leading-tight uppercase tracking-tight">
                TRƯỜNG ĐẠI HỌC ĐIỆN LỰC
              </span>
              <span className="text-[9.5px] font-medium text-[#64748B] dark:text-[#9CB1D3] leading-tight tracking-wider">
                ELECTRIC POWER UNIVERSITY
              </span>
            </div>
          </Link>

          {/* Close button on mobile */}
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 lg:hidden"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. Navigation items */}
        <div className={cn("flex-1 overflow-y-auto px-3.5 py-4 space-y-1.5 no-scrollbar", collapsed && "lg:px-3")}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.id, item.href);

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onCloseMobile}
                title={collapsed ? item.title : undefined}
                aria-label={collapsed ? item.title : undefined}
                className={cn(
                  "relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group",
                  collapsed && "lg:justify-center lg:px-0",
                  active
                    ? "bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] font-semibold shadow-xs"
                    : "text-[#5A6F96] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F4F8FD] dark:hover:bg-[#112340]"
                )}
              >
                {/* Active Indicator Bar on Left */}
                {active && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 bg-[#0866F5] rounded-r-full" />
                )}

                <Icon
                  className={cn(
                    "w-5 h-5 shrink-0 transition-colors",
                    active
                      ? "text-[#0866F5] dark:text-[#3B82F6]"
                      : "text-[#64748B] dark:text-[#94A3B8] group-hover:text-[#0866F5] dark:group-hover:text-[#3B82F6]"
                  )}
                />
                <span className={cn("truncate", label)}>{item.title}</span>
              </Link>
            );
          })}
        </div>

        {/* 3. Collapse toggle (desktop) */}
        <div className="hidden lg:block px-3 py-2 border-t border-[#E3ECF8] dark:border-[#1E3250]">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
            title={collapsed ? "Mở rộng menu" : undefined}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F4F8FD] dark:hover:bg-[#112340] transition-colors"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4 mx-auto" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Thu gọn menu</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
