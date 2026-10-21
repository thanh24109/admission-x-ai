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
  LogOut,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { candidateProfile } from "@/data/candidateMockData";
import { useMockAuth } from "@/lib/mockAuth";

interface CandidateSidebarProps {
  isOpenOnMobile?: boolean;
  onCloseMobile?: () => void;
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
  { id: "news", title: "Tin tức học vụ", href: "/candidate/notifications", icon: Bell },
  { id: "support", title: "Liên hệ hỗ trợ", href: "/candidate/support", icon: Headphones },
];

export function CandidateSidebar({
  isOpenOnMobile = false,
  onCloseMobile,
  className,
}: CandidateSidebarProps) {
  const pathname = usePathname();
  const { isMock, user, logout } = useMockAuth();

  const displayName = isMock && user ? user.name : candidateProfile.name;
  const displayRole = "Sinh viên";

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
          "fixed top-0 bottom-0 left-0 z-50 flex flex-col w-[260px] bg-white dark:bg-[#0A1730] border-r border-[#E3ECF8] dark:border-[#1E3250] transition-transform duration-300 ease-in-out lg:translate-x-0",
          isOpenOnMobile ? "translate-x-0 shadow-2xl" : "-translate-x-full lg:translate-x-0",
          className
        )}
      >
        {/* 1. Header / Logo Branding */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <Link href="/candidate" className="flex items-center gap-3 group">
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
            <div className="flex flex-col">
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
        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1.5 no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isItemActive(item.id, item.href);

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onCloseMobile}
                className={cn(
                  "relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group",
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
                <span className="truncate">{item.title}</span>
              </Link>
            );
          })}
        </div>

        {/* 3. Bottom User Profile & Settings/Logout Section */}
        <div className="p-4 border-t border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] space-y-3">
          {/* User Info Row */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              {/* Blue Circular Avatar with NA */}
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-[#0866F5] text-white font-bold text-sm shrink-0 shadow-xs">
                NA
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-[#07164F] dark:text-white truncate">
                  {displayName}
                </span>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                  {displayRole}
                </span>
              </div>
            </div>

            {/* Settings button */}
            <Link
              href="/candidate/profile"
              className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0866F5] dark:hover:text-white hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-colors"
              title="Cài đặt"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>

          {/* Logout Action */}
          <div className="pt-1">
            {isMock ? (
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2.5 px-2 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 transition-colors w-full text-left rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>Đăng xuất</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-2.5 px-2 py-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 transition-colors w-full rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>Đăng xuất</span>
              </Link>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
