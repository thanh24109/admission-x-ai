"use client";

import React from "react";
import Link from "next/link";
import { History, Plus, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

interface RoleManagementHeaderProps {
  onOpenCreateRole: () => void;
  onOpenAuditLogs: () => void;
}

export function RoleManagementHeader({
  onOpenCreateRole,
  onOpenAuditLogs,
}: RoleManagementHeaderProps) {
  return (
    <div className="space-y-3 mb-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
      >
        <Link
          href="/admin"
          className="hover:text-primary transition-colors font-medium"
        >
          Tổng quan
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <Link
          href="/admin/users"
          className="hover:text-primary transition-colors font-medium"
        >
          Người dùng
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        <span className="text-slate-800 dark:text-slate-200 font-semibold">
          Phân quyền
        </span>
      </nav>

      {/* Main Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            Quản lý vai trò & Phân quyền
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Thiết lập vai trò người dùng và phân quyền truy cập các chức năng
            trong hệ thống.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <Button
            variant="outline"
            onClick={onOpenAuditLogs}
            className="h-10 px-4 gap-2 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 font-medium text-sm rounded-lg shadow-xs"
          >
            <History className="w-4 h-4 text-slate-500 dark:text-slate-400" />
            <span>Nhật ký thay đổi</span>
          </Button>

          <Button
            onClick={onOpenCreateRole}
            className="h-10 px-4 gap-2 bg-[#0866D9] hover:bg-[#0756b8] text-white font-medium text-sm rounded-lg shadow-sm transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Thêm vai trò</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
