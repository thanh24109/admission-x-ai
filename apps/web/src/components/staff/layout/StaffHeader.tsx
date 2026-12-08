"use client";

import React, { useState } from "react";
import { Search, Bell, Menu, ChevronDown, Check, User, Shield, LogOut } from "lucide-react";
import { AdminThemeToggle } from "@/components/admin/layout/AdminThemeToggle";
import { useAuth } from "@/lib/authContext";
import { roleLabel } from "@/lib/authRoles";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface StaffHeaderProps {
  onToggleSidebar?: () => void;
  userName?: string;
  userRole?: string;
}

export function StaffHeader({
  onToggleSidebar,
  userName = "Nguyễn Văn A",
  userRole = "Cán bộ học vụ",
}: StaffHeaderProps) {
  const [unreadCount, setUnreadCount] = useState(2);
  const { user, logout } = useAuth();

  const displayName = user ? user.name : userName;
  const displayRole = user ? roleLabel(user.role) : userRole;
  const displayEmail = user ? user.email : "staff@epu.edu.vn";

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-[68px] px-6 bg-[#F8FBFF] dark:bg-[#0A1730] border-b border-[#E3ECF8] dark:border-[#253B5B] transition-colors duration-200">
      {/* Left section: Toggle & Global Search */}
      <div className="flex items-center gap-4 flex-1 max-w-xl">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Thu gọn hoặc mở rộng thanh điều hướng"
          className="p-2 rounded-lg text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#142640] transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Search Bar */}
        <div className="relative w-full max-w-[420px]">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#667DAA] dark:text-[#9CB1D3]">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Tìm kiếm tài liệu, sinh viên, câu hỏi, chương trình..."
            aria-label="Tìm kiếm trên hệ thống"
            className="w-full h-10 pl-10 pr-16 text-sm bg-white dark:bg-[#101F38] text-[#07164F] dark:text-[#F1F6FF] placeholder-[#667DAA] dark:placeholder-[#9CB1D3]/70 border border-[#E3ECF8] dark:border-[#253B5B] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0866F5] dark:focus:ring-[#238BFF] focus:border-transparent transition-all shadow-sm"
          />
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-[#667DAA] dark:text-[#9CB1D3] bg-[#F0F5FD] dark:bg-[#142640] border border-[#D5E3F7] dark:border-[#253B5B] rounded">
              Ctrl K
            </kbd>
          </div>
        </div>
      </div>

      {/* Right section: [1. Bell] -> [2. Theme Toggle] -> [3. User Avatar/Name] */}
      <div className="flex items-center gap-4">
        {/* 1. Notification Bell with unread badge 2 */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Thông báo học vụ"
              className="relative p-2.5 rounded-full text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-white dark:hover:bg-[#101F38] border border-transparent hover:border-[#E3ECF8] dark:hover:border-[#253B5B] transition-colors"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#F43F5E] text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-[#0A1730]">
                  {unreadCount}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-2 bg-white dark:bg-[#101F38] border-[#E3ECF8] dark:border-[#253B5B] shadow-lg">
            <div className="flex items-center justify-between px-3 py-2 border-b border-[#E3ECF8] dark:border-[#253B5B]">
              <span className="font-semibold text-sm text-[#07164F] dark:text-white">Thông báo học vụ</span>
              <button
                type="button"
                onClick={() => setUnreadCount(0)}
                className="text-xs text-[#0866F5] dark:text-[#238BFF] hover:underline"
              >
                Đánh dấu đã đọc
              </button>
            </div>
            <div className="py-2 space-y-1">
              <div className="p-2.5 hover:bg-[#F0F5FD] dark:hover:bg-[#142640] rounded-lg transition-colors cursor-pointer">
                <div className="text-xs font-semibold text-[#07164F] dark:text-white">
                  Tài liệu mới cần duyệt: Quy chế đào tạo
                </div>
                <div className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] mt-0.5">
                  10 phút trước · Từ Phòng QLĐT
                </div>
              </div>
              <div className="p-2.5 hover:bg-[#F0F5FD] dark:hover:bg-[#142640] rounded-lg transition-colors cursor-pointer">
                <div className="text-xs font-semibold text-[#07164F] dark:text-white">
                  Câu hỏi sinh viên mới: Lê Thị Mai
                </div>
                <div className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] mt-0.5">
                  30 phút trước · Cần xử lý ưu tiên
                </div>
              </div>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* 2. Light/Dark Mode Toggle */}
        <AdminThemeToggle />

        {/* 3. User Avatar & Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-3 p-1.5 pl-2 rounded-xl hover:bg-white dark:hover:bg-[#101F38] border border-transparent hover:border-[#E3ECF8] dark:hover:border-[#253B5B] transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-center w-9 h-9 rounded-full bg-[#0866F5] text-white font-bold text-sm shadow-sm ring-2 ring-[#0866F5]/20">
                A
              </div>
              <div className="hidden md:flex flex-col text-left">
                <span className="text-sm font-semibold text-[#07164F] dark:text-white leading-tight group-hover:text-[#0866F5] transition-colors">
                  {displayName}
                </span>
                <span className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] leading-tight">
                  {displayRole}
                </span>
              </div>
              <ChevronDown className="w-4 h-4 text-[#667DAA] dark:text-[#9CB1D3] transition-transform group-data-[state=open]:rotate-180" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-1.5 bg-white dark:bg-[#101F38] border-[#E3ECF8] dark:border-[#253B5B] shadow-lg">
            <div className="px-3 py-2 border-b border-[#E3ECF8] dark:border-[#253B5B]">
              <div className="font-semibold text-sm text-[#07164F] dark:text-white">{displayName}</div>
              <div className="text-xs text-[#667DAA] dark:text-[#9CB1D3] truncate">{displayEmail}</div>
            </div>
            <DropdownMenuItem className="gap-2 cursor-pointer text-xs">
              <User className="w-4 h-4 text-[#667DAA]" />
              <span>Hồ sơ cán bộ</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2 cursor-pointer text-xs">
              <Shield className="w-4 h-4 text-[#667DAA]" />
              <span>Phạm vi phân công</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              className="gap-2 cursor-pointer text-xs text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/40"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
