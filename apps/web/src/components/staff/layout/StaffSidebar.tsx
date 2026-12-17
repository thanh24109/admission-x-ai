"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  Home,
  Bot,
  Database,
  BookOpen,
  Newspaper,
  Users,
  BarChart3,
  SlidersHorizontal,
  FileClock,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  LifeBuoy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/authContext";
import { isTicketOnlyRole, roleLabel } from "@/lib/authRoles";

interface StaffSidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

interface NavGroup {
  id: string;
  title: string;
  icon: React.ElementType;
  href?: string;
  hasDividerAbove?: boolean;
  children?: { title: string; href: string }[];
}

export function StaffSidebar({
  collapsed = false,
  onToggleCollapse,
  className,
}: StaffSidebarProps) {
  const pathname = usePathname();
  const { user } = useAuth();
  // Trung tâm CNTT works only on its ticket queue (and may try the chatbot).
  const ticketOnly = isTicketOnlyRole(user?.role);
  // Quản lý nội dung is for Công tác sinh viên only (guarded in app/staff/cms/layout.tsx).
  const managesContent = user?.role === "STUDENT_AFFAIRS";

  // State for expanded menu groups matching the screenshot:
  // "Kho tri thức RAG" is open by default
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    rag: true,
    cms: false,
    programs: false,
    student_support: false,
    reports: false,
    ai_config: false,
    logs: false,
  });

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const navGroups: NavGroup[] = [
    {
      id: "rag",
      title: "Kho tri thức RAG",
      icon: Database,
      children: [
        { title: "Nguồn tri thức", href: "/staff/documents" },
        { title: "Kiểm duyệt tài liệu", href: "/staff/documents/review" },
        { title: "Danh mục", href: "/admin/documents/categories" },
        { title: "Câu hỏi thường gặp", href: "/staff/faq" },
      ],
    },
    ...(managesContent
      ? [
          {
            id: "cms",
            title: "Quản lý nội dung",
            icon: Newspaper,
            hasDividerAbove: true,
            children: [
              { title: "Bài viết & Tin tức", href: "/staff/cms/news" },
              { title: "Hoạt động sinh viên", href: "/staff/cms/announcements" },
              { title: "Banner & Trang tĩnh", href: "/staff/cms/banners" },
            ],
          },
        ]
      : []),
    {
      id: "programs",
      title: "Quản lý chương trình đào tạo",
      icon: BookOpen,
      hasDividerAbove: !managesContent,
      children: [
        { title: "Chương trình đào tạo", href: "/staff/programs" },
        { title: "Học phần", href: "/staff/courses" },
        { title: "Quy chế, quy định", href: "/staff/regulations" },
      ],
    },
    {
      id: "student_support",
      title: "Hỗ trợ sinh viên",
      icon: Users,
      children: [
        { title: "Câu hỏi sinh viên", href: "/staff/questions" },
        { title: "Lịch sử hỗ trợ", href: "/staff/support-history" },
      ],
    },
    {
      id: "reports",
      title: "Thống kê & báo cáo",
      icon: BarChart3,
      children: [
        { title: "Báo cáo tài liệu", href: "/staff/reports" },
        { title: "Thống kê câu hỏi SV", href: "/staff/reports/questions" },
      ],
    },
    {
      id: "ai_config",
      title: "Cấu hình chatbot",
      icon: SlidersHorizontal,
      children: [
        { title: "Giới hạn tham số RAG", href: "/staff/ai-config" },
        { title: "Bộ từ khóa gợi ý", href: "/staff/ai-config/keywords" },
      ],
    },
    {
      id: "logs",
      title: "Nhật ký hoạt động",
      icon: FileClock,
      children: [
        { title: "Hoạt động tài liệu", href: "/staff/logs" },
        { title: "Lịch sử giải đáp SV", href: "/staff/logs/support" },
      ],
    },
  ];

  return (
    <aside
      className={cn(
        "flex flex-col h-screen sticky top-0 transition-all duration-300 ease-in-out z-40 border-r select-none",
        "bg-white dark:bg-[#0B1930] border-[#E3ECF8] dark:border-[#253B5B]",
        collapsed ? "w-[72px]" : "w-[260px]",
        className
      )}
    >
      {/* 1. Header / Logo Section */}
      <div className="flex flex-col px-5 py-4 border-b border-[#E3ECF8] dark:border-[#253B5B]">
        <Link href={ticketOnly ? "/staff/tickets" : "/staff/dashboard"} className="flex items-center gap-3 group">
          <div className="relative w-9 h-9 shrink-0">
            <Image
              src="/asset/logo-dark.svg"
              alt="Logo Trường Đại học Điện lực"
              width={36}
              height={36}
              className="object-contain block dark:hidden"
              priority
            />
            <Image
              src="/asset/logo-light.svg"
              alt="Logo Trường Đại học Điện lực"
              width={36}
              height={36}
              className="object-contain hidden dark:block"
              priority
            />
          </div>

          {!collapsed && (
            <div className="flex flex-col overflow-hidden">
              <span className="text-[12px] font-bold text-[#07164F] dark:text-white leading-tight uppercase tracking-tight">
                TRƯỜNG ĐẠI HỌC ĐIỆN LỰC
              </span>
              <span className="text-[10px] text-[#667DAA] dark:text-[#9CB1D3] leading-tight">
                ELECTRIC POWER UNIVERSITY
              </span>
            </div>
          )}
        </Link>

        {!collapsed && (
          <div className="mt-3">
            <div className="text-xs font-medium text-[#667DAA] dark:text-[#9CB1D3]">
              Cổng thông tin tuyển sinh
            </div>
            <span className="inline-block mt-1.5 px-2.5 py-0.5 text-[11px] font-semibold bg-[#0866F5] text-white rounded-md shadow-sm">
              {user ? roleLabel(user.role) : "Cán bộ học vụ"}
            </span>
          </div>
        )}
      </div>

      {/* 2. Navigation items */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5 no-scrollbar">
        {/* Tổng quan (Active on /staff or /staff/dashboard) */}
        {!ticketOnly && (
        <div>
          <Link
            href="/staff/dashboard"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
              pathname === "/staff" || pathname === "/staff/dashboard"
                ? "bg-[#0866F5] text-white shadow-sm font-semibold"
                : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F0F5FD] dark:hover:bg-[#142640]"
            )}
            title="Tổng quan"
          >
            <Home className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Tổng quan</span>}
          </Link>
        </div>
        )}

        {/* Yêu cầu hỗ trợ (tickets) */}
        <div>
          <Link
            href="/staff/tickets"
            className={cn(
              "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
              pathname.startsWith("/staff/tickets")
                ? "bg-[#0866F5] text-white shadow-sm font-semibold"
                : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F0F5FD] dark:hover:bg-[#142640]"
            )}
            title="Yêu cầu hỗ trợ"
          >
            <LifeBuoy className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Yêu cầu hỗ trợ</span>}
          </Link>
        </div>

        {/* Chat AI học vụ (Test Chatbot) */}
        <div>
          <Link
            href="/staff/chat"
            className={cn(
              "flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150",
              pathname.startsWith("/staff/chat")
                ? "bg-[#0866F5] text-white shadow-sm font-semibold"
                : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F0F5FD] dark:hover:bg-[#142640]"
            )}
            title="Chat AI học vụ"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Bot className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Chat AI học vụ</span>}
            </div>
            {!collapsed && (
              <span
                className={cn(
                  "text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0",
                  pathname.startsWith("/staff/chat")
                    ? "bg-white/20 text-white"
                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                )}
              >
                Test
              </span>
            )}
          </Link>
        </div>

        {/* Collapsible Menu Groups */}
        {(ticketOnly ? [] : navGroups).map((group) => {
          const Icon = group.icon;
          const isOpen = openGroups[group.id];
          const isGroupActive = group.children?.some(
            (child) => pathname === child.href || pathname.startsWith(child.href + "/")
          );

          return (
            <React.Fragment key={group.id}>
              {group.hasDividerAbove && (
                <div className="my-2 border-t border-[#E3ECF8] dark:border-[#1E3048]" />
              )}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left",
                    isGroupActive
                      ? "text-[#0866F5] dark:text-[#238BFF] font-semibold bg-[#F0F5FD]/60 dark:bg-[#142640]/50"
                      : "text-[#07164F] dark:text-[#F1F6FF] hover:bg-[#F0F5FD] dark:hover:bg-[#142640]"
                  )}
                  title={collapsed ? group.title : undefined}
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0 transition-colors",
                        isGroupActive
                          ? "text-[#0866F5] dark:text-[#238BFF]"
                          : "text-[#667DAA] dark:text-[#9CB1D3]"
                      )}
                    />
                    {!collapsed && (
                      <span className="truncate text-xs font-semibold">{group.title}</span>
                    )}
                  </div>

                  {!collapsed && (
                    <div className="text-[#667DAA] dark:text-[#9CB1D3] shrink-0">
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </div>
                  )}
                </button>

                {/* Sub-items */}
                {!collapsed && isOpen && group.children && (
                  <div className="pl-9 pr-2 space-y-1">
                    {group.children.map((child) => {
                      const isChildActive = pathname === child.href;
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={cn(
                            "block py-1.5 px-2 rounded-md text-xs transition-colors",
                            isChildActive
                              ? "text-[#0866F5] dark:text-[#238BFF] font-semibold bg-[#F0F5FD] dark:bg-[#142640]"
                              : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F0F5FD]/60 dark:hover:bg-[#142640]/50"
                          )}
                        >
                          {child.title}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* 3. Bottom collapse toggle */}
      <div className="p-3 border-t border-[#E3ECF8] dark:border-[#253B5B]">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-[#F0F5FD] dark:hover:bg-[#142640] transition-colors"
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
  );
}
