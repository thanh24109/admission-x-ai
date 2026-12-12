"use client";

import React from "react";
import {
  Eye,
  Pencil,
  MoreVertical,
  GraduationCap,
  ShieldCheck,
  UserCheck,
  Lock,
  Unlock,
  FileClock,
  Trash2,
  KeyRound,
} from "lucide-react";
import { AdminUser } from "@/types/user";
import type { DetailTab } from "./UserDetailSheet";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserTableRowProps {
  user: AdminUser;
  isSelected: boolean;
  isChecked: boolean;
  isSelf?: boolean;
  onSelect: (user: AdminUser) => void;
  onToggleCheck: (checked: boolean) => void;
  onEdit: (user: AdminUser) => void;
  onToggleLock: (user: AdminUser) => void;
  onDelete: (user: AdminUser) => void;
  onResetPassword: (user: AdminUser) => void;
  /** Opens the detail panel on a given tab. */
  onOpenTab: (user: AdminUser, tab: DetailTab) => void;
}

export function UserTableRow({
  user,
  isSelected,
  isChecked,
  isSelf = false,
  onSelect,
  onToggleCheck,
  onEdit,
  onToggleLock,
  onDelete,
  onResetPassword,
  onOpenTab,
}: UserTableRowProps) {
  // Role badge renderer
  const renderRoleBadge = () => {
    switch (user.role) {
      case "student":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#EBF3FE] text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-100 dark:border-blue-900/40">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Sinh viên</span>
          </span>
        );
      case "officer":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FFEDD5] text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-300 border border-orange-100 dark:border-orange-900/40">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Cán bộ</span>
          </span>
        );
      case "student_affairs":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FEF3C7] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300 border border-amber-100 dark:border-amber-900/40">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Công tác sinh viên</span>
          </span>
        );
      case "it_support":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#CFFAFE] text-[#0E7490] dark:bg-cyan-950/60 dark:text-cyan-300 border border-cyan-100 dark:border-cyan-900/40">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Trung tâm CNTT</span>
          </span>
        );
      case "admin":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#EDE9FE] text-[#7C3AED] dark:bg-purple-950/60 dark:text-purple-300 border border-purple-100 dark:border-purple-900/40">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Quản trị viên</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700">
            {user.roleLabel}
          </span>
        );
    }
  };

  // Status badge renderer
  const renderStatusBadge = () => {
    switch (user.status) {
      case "active":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#DCFCE7] text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-900/40">
            <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
            <span>Đang hoạt động</span>
          </span>
        );
      case "suspended":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FEF3C7] text-[#D97706] dark:bg-amber-950/50 dark:text-amber-400 border border-amber-200/80 dark:border-amber-900/40">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
            <span>Tạm khóa</span>
          </span>
        );
      case "locked":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FEE2E2] text-[#DC2626] dark:bg-red-950/50 dark:text-red-400 border border-red-200/80 dark:border-red-900/40">
            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" />
            <span>Đã khóa</span>
          </span>
        );
      default:
        return <span>{user.statusLabel}</span>;
    }
  };

  const getInitials = (name: string) => {
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <tr
      onClick={() => onSelect(user)}
      className={`group border-b border-[#E3ECF8] dark:border-[#1E3048] transition-colors cursor-pointer ${
        isSelected
          ? "bg-[#F0F5FD] dark:bg-[#142640]/70"
          : "hover:bg-[#F8FAFC] dark:hover:bg-[#0F2038]"
      }`}
    >
      {/* 1. Checkbox */}
      <td
        className="py-3 px-3 w-10 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <Checkbox
          checked={isChecked}
          onChange={(e) => onToggleCheck(e.target.checked)}
          className="border-[#CBD5E1] dark:border-slate-700"
        />
      </td>

      {/* 2. Order # */}
      <td className="py-3 px-2 text-xs font-medium text-[#667DAA] dark:text-[#9CB1D3] w-8">
        {user.orderNumber}
      </td>

      {/* 3. Người dùng: Avatar (Initials colored) + Name + Email */}
      <td className="py-3 px-3 min-w-[200px]">
        <div className="flex items-center gap-2.5">
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 bg-[#F1F5F9] dark:bg-slate-800 text-[#0F172A] dark:text-slate-100 border border-[#E2E8F0] dark:border-slate-700"
          >
            {getInitials(user.name)}
          </div>
          <div>
            <div className="text-xs font-bold text-[#07164F] dark:text-white leading-tight">
              {user.name}
            </div>
            <div className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] leading-tight mt-0.5">
              {user.email}
            </div>
            {user.mustChangePassword && (
              <span
                title="Người dùng chưa đổi mật khẩu tạm được cấp"
                className="inline-flex mt-1 px-1.5 py-px rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50"
              >
                Mật khẩu tạm
              </span>
            )}
          </div>
        </div>
      </td>

      {/* 4. Mã định danh */}
      <td className="py-3 px-3 text-xs font-medium text-[#07164F] dark:text-slate-200">
        {user.code || <span className="text-[#667DAA] dark:text-[#9CB1D3]">—</span>}
      </td>

      {/* 5. Vai trò */}
      <td className="py-3 px-3 whitespace-nowrap">{renderRoleBadge()}</td>

      {/* 6. Đơn vị */}
      <td
        className="py-3 px-3 text-xs text-[#07164F] dark:text-slate-200 max-w-[160px] truncate"
        title={user.department || undefined}
      >
        {user.department || <span className="text-[#667DAA] dark:text-[#9CB1D3]">—</span>}
      </td>

      {/* 7. Trạng thái */}
      <td className="py-3 px-3 whitespace-nowrap">{renderStatusBadge()}</td>

      {/* 8. Ngày tạo */}
      <td className="py-3 px-3 text-xs whitespace-nowrap">
        <div className="text-[#07164F] dark:text-white font-medium">
          {user.createdAt}
        </div>
        <div className="text-[10px] text-[#667DAA] dark:text-[#9CB1D3]">
          {user.createdTime}
        </div>
      </td>

      {/* 9. Thao tác */}
      <td
        className="py-3 px-3 text-right whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-end gap-1">
          {/* Eye button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onSelect(user)}
            title="Xem chi tiết"
            className="h-7 w-7 text-[#0866F5] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md"
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>

          {/* Pencil button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onEdit(user)}
            title="Chỉnh sửa thông tin"
            className="h-7 w-7 text-[#0866F5] hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-md"
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>

          {/* More actions dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Thao tác khác"
                className="h-7 w-7 text-[#667DAA] hover:text-[#07164F] dark:text-[#9CB1D3] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 text-xs">
              <DropdownMenuItem
                onClick={() => onSelect(user)}
                className="cursor-pointer flex items-center gap-2"
              >
                <Eye className="w-3.5 h-3.5 text-[#0866F5]" />
                <span>Xem chi tiết hồ sơ</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => onEdit(user)}
                className="cursor-pointer flex items-center gap-2"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-500" />
                <span>Chỉnh sửa thông tin</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => onOpenTab(user, "roles")}
                className="cursor-pointer flex items-center gap-2"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-purple-500" />
                <span>Vai trò &amp; phân quyền</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onClick={() => onOpenTab(user, "activity")}
                className="cursor-pointer flex items-center gap-2"
              >
                <FileClock className="w-3.5 h-3.5 text-slate-500" />
                <span>Xem nhật ký hoạt động</span>
              </DropdownMenuItem>

              {!isSelf && <DropdownMenuSeparator />}

              {!isSelf && (
                <DropdownMenuItem
                  onClick={() => onToggleLock(user)}
                  className={`cursor-pointer flex items-center gap-2 ${
                    user.status !== "active"
                      ? "text-emerald-600 focus:text-emerald-600"
                      : "text-rose-600 focus:text-rose-600"
                  }`}
                >
                  {user.status !== "active" ? (
                    <>
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở khóa tài khoản</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Khóa tài khoản</span>
                    </>
                  )}
                </DropdownMenuItem>
              )}

              {!isSelf && (
                <DropdownMenuItem
                  onClick={() => onResetPassword(user)}
                  className="cursor-pointer flex items-center gap-2"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-600" />
                  <span>Đặt lại mật khẩu tạm</span>
                </DropdownMenuItem>
              )}

              {!isSelf && (
                <DropdownMenuItem
                  onClick={() => onDelete(user)}
                  className="cursor-pointer flex items-center gap-2 text-rose-600 focus:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Xóa tài khoản</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </td>
    </tr>
  );
}
