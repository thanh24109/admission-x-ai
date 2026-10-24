"use client";

import React, { useState } from "react";
import {
  Search,
  ChevronDown,
  Pencil,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Eye,
  Copy,
  Power,
  Trash2,
} from "lucide-react";
import { Role } from "@/types/role";
import { RoleIcon } from "./RoleIcon";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface RoleListPanelProps {
  roles: Role[];
  selectedRoleId: string;
  onSelectRole: (role: Role) => void;
  onEditRole: (role: Role) => void;
  onDeleteRole: (role: Role) => void;
  onToggleStatus: (role: Role) => void;
  onCloneRole: (role: Role) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
}

export function RoleListPanel({
  roles,
  selectedRoleId,
  onSelectRole,
  onEditRole,
  onDeleteRole,
  onToggleStatus,
  onCloneRole,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}: RoleListPanelProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Filter roles
  const filteredRoles = roles.filter((role) => {
    const matchesSearch =
      role.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      role.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      role.description.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "all" ? true : role.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Pagination calculation
  const totalItems = filteredRoles.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedRoles = filteredRoles.slice(startIndex, endIndex);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between min-h-[640px]">
      <div>
        {/* Panel Header */}
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Danh sách vai trò
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Quản lý, chỉnh sửa và cấu hình quyền cho từng vai trò.
          </p>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm kiếm theo tên vai trò, mô tả..."
              className="pl-9 h-9 text-xs bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 rounded-lg focus-visible:ring-1 focus-visible:ring-primary"
            />
          </div>

          {/* Status Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="h-9 px-3 gap-2 text-xs bg-slate-50/70 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 rounded-lg justify-between"
              >
                <span>
                  {statusFilter === "all"
                    ? "Tất cả trạng thái"
                    : statusFilter === "active"
                    ? "Đang hoạt động"
                    : "Đã tạm khóa"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 text-xs">
              <DropdownMenuItem onClick={() => onStatusFilterChange("all")}>
                Tất cả trạng thái
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatusFilterChange("active")}>
                Đang hoạt động
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onStatusFilterChange("inactive")}>
                Đã tạm khóa
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Roles Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-100 dark:border-slate-800/80">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-600 dark:text-slate-400 font-medium">
                <th className="py-2.5 px-3 text-center w-10">#</th>
                <th className="py-2.5 px-3 min-w-[150px]">Tên vai trò</th>
                <th className="py-2.5 px-3 min-w-[170px]">Mô tả</th>
                <th className="py-2.5 px-3 text-center min-w-[90px]">
                  Số người dùng
                </th>
                <th className="py-2.5 px-3 text-center min-w-[110px]">
                  Trạng thái
                </th>
                <th className="py-2.5 px-3 text-right min-w-[70px]">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {paginatedRoles.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 text-center text-slate-400 dark:text-slate-500"
                  >
                    Không tìm thấy vai trò phù hợp
                  </td>
                </tr>
              ) : (
                paginatedRoles.map((role, idx) => {
                  const isSelected = role.id === selectedRoleId;
                  const rowNumber = startIndex + idx + 1;

                  return (
                    <tr
                      key={role.id}
                      onClick={() => onSelectRole(role)}
                      className={cn(
                        "group cursor-pointer transition-colors relative",
                        isSelected
                          ? "bg-blue-50/60 dark:bg-blue-950/30 font-medium"
                          : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      )}
                    >
                      {/* Row Index with Selected indicator line */}
                      <td className="py-3 px-3 text-center text-slate-400 dark:text-slate-500 relative">
                        {isSelected && (
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#0866D9] rounded-r" />
                        )}
                        <span>{rowNumber}</span>
                      </td>

                      {/* Role Info */}
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <RoleIcon
                            iconType={role.iconType}
                            colorClass={role.colorClass}
                            size="sm"
                          />
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white leading-tight">
                              {role.name}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                              {role.code}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Description */}
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                        {role.description}
                      </td>

                      {/* User count */}
                      <td className="py-3 px-3 text-center text-slate-700 dark:text-slate-300 font-medium">
                        {role.userCount.toLocaleString("vi-VN")}
                      </td>

                      {/* Status badge */}
                      <td className="py-3 px-3 text-center">
                        {role.status === "active" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Đang hoạt động</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800/50">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>Đã tạm khóa</span>
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3 px-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onEditRole(role)}
                            className="h-7 w-7 text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-md"
                            title="Chỉnh sửa vai trò"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44 text-xs">
                              <DropdownMenuItem onClick={() => onSelectRole(role)}>
                                <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                <span>Xem chi tiết</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => onEditRole(role)}>
                                <Pencil className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                <span>Chỉnh sửa</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => onCloneRole(role)}>
                                <Copy className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                <span>Nhân bản vai trò</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => onToggleStatus(role)}>
                                <Power className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                <span>
                                  {role.status === "active"
                                    ? "Tạm khóa vai trò"
                                    : "Kích hoạt vai trò"}
                                </span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => onDeleteRole(role)}
                                disabled={role.isSystem || role.userCount > 0}
                                className={cn(
                                  role.isSystem || role.userCount > 0
                                    ? "opacity-50 cursor-not-allowed"
                                    : "text-rose-600 focus:text-rose-600 focus:bg-rose-50 dark:focus:bg-rose-950/50"
                                )}
                              >
                                <Trash2 className="w-3.5 h-3.5 mr-2" />
                                <span>Xóa vai trò</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Footer */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div>
          {totalItems > 0 ? (
            <span>
              Hiển thị {startIndex + 1} - {endIndex} trong {totalItems} vai trò
            </span>
          ) : (
            <span>0 vai trò</span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Page numbers */}
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-7 w-7 rounded-md border-slate-200 dark:border-slate-800"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>

            {Array.from({ length: totalPages }).map((_, i) => {
              const p = i + 1;
              const isActive = p === currentPage;
              return (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={cn(
                    "h-7 w-7 rounded-md font-medium text-xs transition-colors",
                    isActive
                      ? "bg-[#0866D9] text-white"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  )}
                >
                  {p}
                </button>
              );
            })}

            <Button
              variant="outline"
              size="icon"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 w-7 rounded-md border-slate-200 dark:border-slate-800"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>

          {/* Page Size */}
          <div className="flex items-center gap-1.5">
            <span>Hiển thị</span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                  <span>{pageSize} / trang</span>
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-28 text-xs">
                <DropdownMenuItem onClick={() => setPageSize(10)}>
                  10 / trang
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPageSize(20)}>
                  20 / trang
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPageSize(50)}>
                  50 / trang
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </div>
  );
}
