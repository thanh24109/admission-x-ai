"use client";

import React from "react";
import Link from "next/link";
import {
  X,
  User,
  Mail,
  Phone,
  CreditCard,
  Calendar,
  UserCheck,
  Building2,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ShieldCheck,
  Pencil,
  Lock,
  Unlock,
  ExternalLink,
  Clock,
  Activity,
  AlertCircle,
  Trash2,
  LogIn,
  Check,
  Repeat,
  KeyRound,
} from "lucide-react";
import { AdminUser, RoleInfo } from "@/types/user";
import { Button } from "@/components/ui/button";

export type DetailTab = "info" | "roles" | "activity";

interface UserDetailSheetProps {
  user: AdminUser;
  tab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
  /** System roles from GET /admin/roles (empty while loading). */
  roles: RoleInfo[];
  /** The signed-in administrator: lock and delete are hidden (the API refuses them too). */
  isSelf?: boolean;
  onClose: () => void;
  onEdit: (user: AdminUser) => void;
  onToggleLock: (user: AdminUser) => void;
  onDelete: (user: AdminUser) => void;
  onChangeRole: (user: AdminUser) => void;
  onResetPassword: (user: AdminUser) => void;
}

const NOT_SET = "Chưa cập nhật";

export function UserDetailSheet({
  user,
  tab: activeTab,
  onTabChange: setActiveTab,
  roles,
  isSelf = false,
  onClose,
  onEdit,
  onToggleLock,
  onDelete,
  onChangeRole,
  onResetPassword,
}: UserDetailSheetProps) {
  const roleInfo = roles.find((r) => r.role === user.role);

  const getInitials = (name: string) => {
    const parts = name.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const renderRoleBadge = () => {
    switch (user.role) {
      case "student":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EBF3FE] text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-100 dark:border-blue-900/40">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Sinh viên</span>
          </span>
        );
      case "officer":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FFEDD5] text-[#EA580C] dark:bg-orange-950/60 dark:text-orange-300 border border-orange-100 dark:border-orange-900/40">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Cán bộ</span>
          </span>
        );
      case "admin":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EDE9FE] text-[#7C3AED] dark:bg-purple-950/60 dark:text-purple-300 border border-purple-100 dark:border-purple-900/40">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Quản trị viên</span>
          </span>
        );
      default:
        return <span>{user.roleLabel}</span>;
    }
  };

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
    }
  };

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-xl p-5 shadow-xs flex flex-col justify-between min-h-[620px] w-full lg:w-[380px] xl:w-[410px] shrink-0">
      <div>
        {/* Top Header: Close button & Avatar Profile (Initials circle) */}
        <div className="relative flex flex-col items-center text-center pb-4 border-b border-[#E3ECF8] dark:border-[#1E3048]">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-0 top-0 p-1 text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            title="Đóng chi tiết"
          >
            <X className="w-4 h-4" />
          </button>

          <div
            className="h-16 w-16 rounded-full flex items-center justify-center text-xl font-bold bg-[#F1F5F9] dark:bg-slate-800 text-[#0F172A] dark:text-white border-2 border-white dark:border-[#1E3048] shadow-sm"
          >
            {getInitials(user.name)}
          </div>

          <h3 className="text-base font-bold text-[#07164F] dark:text-white mt-2.5">
            {user.name}
          </h3>

          <div className="mt-1.5">{renderStatusBadge()}</div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-[#E3ECF8] dark:border-[#1E3048] mt-3">
          <button
            type="button"
            onClick={() => setActiveTab("info")}
            className={`py-2 text-xs font-semibold relative transition-colors ${
              activeTab === "info"
                ? "text-[#0866F5] border-b-2 border-[#0866F5]"
                : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white"
            }`}
          >
            Thông tin
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("roles")}
            className={`py-2 text-xs font-semibold relative transition-colors ${
              activeTab === "roles"
                ? "text-[#0866F5] border-b-2 border-[#0866F5]"
                : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white"
            }`}
          >
            Vai trò & Phân quyền
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`py-2 text-xs font-semibold relative transition-colors ${
              activeTab === "activity"
                ? "text-[#0866F5] border-b-2 border-[#0866F5]"
                : "text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#07164F] dark:hover:text-white"
            }`}
          >
            Nhật ký hoạt động
          </button>
        </div>

        {/* Tab 1: Thông tin */}
        {activeTab === "info" && (
          <div className="py-4 space-y-4 text-xs">
            {/* Section A: Thông tin cá nhân */}
            <div>
              <div className="font-bold text-[#07164F] dark:text-white mb-2.5">
                Thông tin cá nhân
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <User className="w-3.5 h-3.5" />
                    <span>Họ và tên</span>
                  </div>
                  <span className="font-semibold text-[#07164F] dark:text-white">
                    {user.name}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <Mail className="w-3.5 h-3.5" />
                    <span>Email</span>
                  </div>
                  <span className="font-medium text-[#07164F] dark:text-white">
                    {user.email}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <Phone className="w-3.5 h-3.5" />
                    <span>Số điện thoại</span>
                  </div>
                  <span className="font-medium text-[#07164F] dark:text-white">
                    {user.phone || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Mã định danh</span>
                  </div>
                  <span className="font-semibold text-[#07164F] dark:text-white">
                    {user.code || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Ngày sinh</span>
                  </div>
                  <span className="font-medium text-[#07164F] dark:text-white">
                    {user.dob || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Giới tính</span>
                  </div>
                  <span className="font-medium text-[#07164F] dark:text-white">
                    {user.gender || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                  </span>
                </div>
              </div>
            </div>

            {/* Section B: Thông tin tổ chức */}
            <div className="pt-2 border-t border-[#E3ECF8] dark:border-[#1E3048]">
              <div className="font-bold text-[#07164F] dark:text-white mb-2.5">
                Thông tin tổ chức
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Vai trò</span>
                  </div>
                  <div>{renderRoleBadge()}</div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Đơn vị</span>
                  </div>
                  <span
                    className="font-medium text-[#07164F] dark:text-white text-right max-w-[210px] truncate"
                    title={user.department || undefined}
                  >
                    {user.department || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                  </span>
                </div>

                {user.role === "student" && (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Lớp</span>
                      </div>
                      <span className="font-semibold text-[#07164F] dark:text-white">
                        {user.className || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                        <CalendarDays className="w-3.5 h-3.5" />
                        <span>Niên khóa</span>
                      </div>
                      <span className="font-medium text-[#07164F] dark:text-white">
                        {user.academicYear || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">{NOT_SET}</span>}
                      </span>
                    </div>
                  </>
                )}

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <Activity className="w-3.5 h-3.5" />
                    <span>Trạng thái</span>
                  </div>
                  <div>{renderStatusBadge()}</div>
                </div>
              </div>
            </div>

            {/* Section C: Tài khoản */}
            <div className="pt-2 border-t border-[#E3ECF8] dark:border-[#1E3048]">
              <div className="font-bold text-[#07164F] dark:text-white mb-2.5">Tài khoản</div>
              {user.mustChangePassword && (
                <div className="flex gap-2 p-2.5 mb-2.5 rounded-lg border border-amber-200 bg-amber-50/70 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                  <span className="text-[11px] leading-relaxed">
                    Người dùng chưa đổi mật khẩu tạm được cấp.
                  </span>
                </div>
              )}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Ngày tạo</span>
                  </div>
                  <span className="font-medium text-[#07164F] dark:text-white">
                    {user.createdAt} {user.createdTime}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#667DAA] dark:text-[#9CB1D3]">
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Đăng nhập gần nhất</span>
                  </div>
                  <span className="font-medium text-[#07164F] dark:text-white">
                    {user.lastLogin || <span className="font-normal text-[#667DAA] dark:text-[#9CB1D3]">Chưa đăng nhập</span>}
                  </span>
                </div>
              </div>
              {!isSelf && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onResetPassword(user)}
                  className="w-full mt-3 h-8 text-xs font-medium text-amber-700 border-amber-200 hover:bg-amber-50 dark:text-amber-300 dark:border-amber-900/50 dark:hover:bg-amber-950/30"
                >
                  <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                  <span>Đặt lại mật khẩu tạm</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Vai trò & Phân quyền */}
        {activeTab === "roles" && (
          <div className="py-4 space-y-3 text-xs">
            <div className="bg-[#F8FAFC] dark:bg-[#071326] p-3 rounded-lg border border-[#E3ECF8] dark:border-[#253B5B]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-[#07164F] dark:text-white">
                  Vai trò chính
                </span>
                {renderRoleBadge()}
              </div>
              <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">
                {roleInfo?.description}
              </p>
              {roleInfo && (
                <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] mt-1">
                  {roleInfo.userCount.toLocaleString("vi-VN")} tài khoản đang có vai trò này.
                </p>
              )}
            </div>

            <div className="p-3 rounded-lg border border-[#E3ECF8] dark:border-[#253B5B]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-[#07164F] dark:text-white">
                  Quyền trong hệ thống
                </span>
                {roleInfo && (
                  <span className="font-bold text-[#0866F5]">
                    {roleInfo.permissions.length} quyền
                  </span>
                )}
              </div>
              {roleInfo ? (
                <ul className="space-y-1.5">
                  {roleInfo.permissions.map((permission) => (
                    <li key={permission.code} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-px" />
                      <span className="text-[#07164F] dark:text-slate-200">{permission.label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">
                  Không tải được danh sách quyền.
                </p>
              )}
              <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed pt-2 mt-2 border-t border-[#E3ECF8] dark:border-[#1E3048]">
                Quyền được gắn theo vai trò hệ thống và áp dụng ở máy chủ cho mọi yêu cầu.
              </p>
            </div>

            {isSelf ? (
              <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] text-center">
                Bạn không thể tự đổi vai trò của chính mình.
              </p>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onChangeRole(user)}
                className="w-full text-xs font-semibold text-[#0866F5] border-[#0866F5]/30 hover:bg-blue-50 dark:hover:bg-blue-950/30"
              >
                <Repeat className="w-3.5 h-3.5 mr-1.5" />
                <span>Đổi vai trò</span>
              </Button>
            )}

            <Link
              href="/admin/users/roles"
              className="flex items-center justify-center gap-1.5 text-[11px] text-[#667DAA] dark:text-[#9CB1D3] hover:text-[#0866F5]"
            >
              <ShieldCheck className="w-3 h-3" />
              <span>Xem trang Vai trò &amp; Phân quyền</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        )}

        {/* Tab 3: Nhật ký hoạt động */}
        {activeTab === "activity" && (
          <div className="py-4 space-y-3 text-xs max-h-[380px] overflow-y-auto pr-1">
            {(!user.activities || user.activities.length === 0) ? (
              <div className="py-8 text-center text-slate-400">
                <Clock className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <span>Chưa có nhật ký ghi nhận</span>
              </div>
            ) : (
              <div className="relative pl-4 space-y-3.5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-[#E3ECF8] dark:before:bg-[#1E3048]">
                {user.activities.map((act) => (
                  <div key={act.id} className="relative">
                    <span className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-[#0866F5] ring-4 ring-white dark:ring-[#0B1930]" />
                    <div className="font-medium text-[#07164F] dark:text-white leading-snug">
                      {act.action}
                    </div>
                    <div className="text-[10px] text-[#667DAA] dark:text-[#9CB1D3] mt-0.5 flex items-center gap-1.5">
                      <span>{act.timestamp}</span>
                      <span>•</span>
                      <span>{act.actor}</span>
                    </div>
                    {act.details && (
                      <div className="mt-1 text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-900/60 p-1.5 rounded border border-slate-200/60 dark:border-slate-800">
                        {act.details}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer action buttons: Chỉnh sửa, Khóa / Mở khóa, Xóa */}
      <div className="pt-4 border-t border-[#E3ECF8] dark:border-[#1E3048] mt-3 space-y-2">
        {isSelf && (
          <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] text-center">
            Đây là tài khoản của bạn: không thể tự khóa hoặc tự xóa.
          </p>
        )}
        <div className={`grid gap-2.5 ${isSelf ? "grid-cols-1" : "grid-cols-2"}`}>
          <Button
            type="button"
            variant="outline"
            onClick={() => onEdit(user)}
            className="h-9 text-xs font-semibold border-[#E3ECF8] dark:border-[#253B5B] text-[#07164F] dark:text-white hover:bg-[#F0F5FD] dark:hover:bg-[#142640] rounded-lg flex items-center justify-center gap-1.5"
          >
            <Pencil className="w-3.5 h-3.5 text-[#0866F5]" />
            <span>Chỉnh sửa</span>
          </Button>

          {!isSelf && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onToggleLock(user)}
              className={`h-9 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 ${
                user.status !== "active"
                  ? "text-emerald-600 border-emerald-200 dark:border-emerald-900/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  : "text-rose-600 border-rose-200 dark:border-rose-900/50 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              }`}
            >
              {user.status !== "active" ? (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Mở khóa</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Khóa tài khoản</span>
                </>
              )}
            </Button>
          )}
        </div>
        {!isSelf && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onDelete(user)}
            className="w-full h-8 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa tài khoản</span>
          </Button>
        )}
      </div>
    </div>
  );
}
