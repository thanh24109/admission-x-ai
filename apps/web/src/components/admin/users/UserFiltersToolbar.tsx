"use client";

import React from "react";
import { Search, ChevronDown, Calendar, RotateCcw, Check } from "lucide-react";
import { CreatedRange, UserFilterCriteria, UserRoleType, UserStatusType } from "@/types/user";
import { CREATED_RANGE_LABELS } from "@/lib/adminUsers";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface UserFiltersToolbarProps {
  filter: UserFilterCriteria;
  departments: string[];
  onFilterChange: (newFilter: UserFilterCriteria) => void;
  onResetFilter: () => void;
}

const roleOptions: { value: string; label: string }[] = [
  { value: "all", label: "Tất cả vai trò" },
  { value: "student", label: "Sinh viên" },
  { value: "officer", label: "Cán bộ" },
  { value: "student_affairs", label: "Công tác sinh viên" },
  { value: "it_support", label: "Trung tâm CNTT" },
  { value: "admin", label: "Quản trị viên" },
];

const statusOptions: { value: string; label: string }[] = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Đang hoạt động" },
  { value: "suspended", label: "Tạm khóa" },
  { value: "locked", label: "Đã khóa" },
];

const createdRangeOptions = Object.entries(CREATED_RANGE_LABELS) as [CreatedRange, string][];

const triggerClass =
  "h-9 px-3 text-xs font-normal border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#07164F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5";

export function UserFiltersToolbar({
  filter,
  departments,
  onFilterChange,
  onResetFilter,
}: UserFiltersToolbarProps) {
  const isFiltered =
    Boolean(filter.query) ||
    filter.role !== "all" ||
    filter.status !== "all" ||
    filter.department !== "all" ||
    filter.createdRange !== "all";

  const currentRoleLabel =
    roleOptions.find((r) => r.value === filter.role)?.label || "Tất cả vai trò";

  const currentStatusLabel =
    statusOptions.find((s) => s.value === filter.status)?.label || "Tất cả trạng thái";

  const currentDeptLabel =
    filter.department === "all" ? "Tất cả đơn vị" : filter.department;

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-xl p-3 shadow-xs space-y-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search input */}
        <div className="relative flex-1 min-w-[280px]">
          <Search className="w-4 h-4 text-[#667DAA] dark:text-[#9CB1D3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={filter.query}
            onChange={(e) => onFilterChange({ ...filter, query: e.target.value })}
            placeholder="Tìm kiếm theo tên, mã sinh viên/cán bộ, email, phòng ban..."
            aria-label="Tìm kiếm người dùng"
            maxLength={200}
            className="pl-9 h-9 text-xs bg-[#F8FAFC] dark:bg-[#071326] border-[#E3ECF8] dark:border-[#253B5B] rounded-lg text-[#07164F] dark:text-white placeholder:text-[#667DAA] dark:placeholder:text-[#9CB1D3] focus-visible:ring-1 focus-visible:ring-[#0866F5]"
          />
        </div>

        {/* Filter 1: Vai trò */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className={triggerClass}>
              <span>{currentRoleLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44 text-xs">
            {roleOptions.map((opt) => (
              <DropdownMenuItem
                key={opt.value}
                onClick={() => onFilterChange({ ...filter, role: opt.value as UserRoleType | "all" })}
                className="flex items-center justify-between cursor-pointer"
              >
                <span>{opt.label}</span>
                {filter.role === opt.value && <Check className="w-3.5 h-3.5 text-[#0866F5]" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Filter 2: Trạng thái */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className={triggerClass}>
              <span>{currentStatusLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-44 text-xs">
            {statusOptions.map((opt) => (
              <DropdownMenuItem
                key={opt.value}
                onClick={() =>
                  onFilterChange({ ...filter, status: opt.value as UserStatusType | "all" })
                }
                className="flex items-center justify-between cursor-pointer"
              >
                <span>{opt.label}</span>
                {filter.status === opt.value && <Check className="w-3.5 h-3.5 text-[#0866F5]" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Filter 3: Đơn vị */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className={`${triggerClass} max-w-[200px]`}>
              <span className="truncate">{currentDeptLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3] shrink-0" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56 text-xs max-h-64 overflow-y-auto">
            <DropdownMenuItem
              onClick={() => onFilterChange({ ...filter, department: "all" })}
              className="flex items-center justify-between cursor-pointer"
            >
              <span>Tất cả đơn vị</span>
              {filter.department === "all" && <Check className="w-3.5 h-3.5 text-[#0866F5]" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {departments.map((dept) => (
              <DropdownMenuItem
                key={dept}
                onClick={() => onFilterChange({ ...filter, department: dept })}
                className="flex items-center justify-between cursor-pointer"
              >
                <span className="truncate">{dept}</span>
                {filter.department === dept && <Check className="w-3.5 h-3.5 text-[#0866F5] shrink-0" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Filter 4: Thời gian tạo */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className={triggerClass}>
              <Calendar className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3]" />
              <span>{CREATED_RANGE_LABELS[filter.createdRange]}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48 text-xs">
            {createdRangeOptions.map(([value, label]) => (
              <DropdownMenuItem
                key={value}
                onClick={() => onFilterChange({ ...filter, createdRange: value })}
                className="flex items-center justify-between cursor-pointer"
              >
                <span>{value === "all" ? "Mọi thời điểm" : label}</span>
                {filter.createdRange === value && <Check className="w-3.5 h-3.5 text-[#0866F5]" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Reset */}
        {isFiltered && (
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetFilter}
              className="h-9 px-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đặt lại</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
