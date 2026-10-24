"use client";

import React, { useState } from "react";
import { Search, ChevronDown, Calendar, SlidersHorizontal, RotateCcw, Check } from "lucide-react";
import { UserFilterCriteria, UserRoleType, UserStatusType } from "@/types/user";
import { MOCK_DEPARTMENTS } from "@/data/userMockData";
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
  onFilterChange: (newFilter: UserFilterCriteria) => void;
  onResetFilter: () => void;
}

export function UserFiltersToolbar({
  filter,
  onFilterChange,
  onResetFilter,
}: UserFiltersToolbarProps) {
  const [dateLabel, setDateLabel] = useState<string>("Thời gian tạo");

  const roleOptions: { value: string; label: string }[] = [
    { value: "all", label: "Tất cả vai trò" },
    { value: "student", label: "Sinh viên" },
    { value: "officer", label: "Cán bộ" },
    { value: "admin", label: "Quản trị viên" },
  ];

  const statusOptions: { value: string; label: string }[] = [
    { value: "all", label: "Tất cả trạng thái" },
    { value: "active", label: "Đang hoạt động" },
    { value: "suspended", label: "Tạm khóa" },
    { value: "locked", label: "Đã khóa" },
  ];

  const dateOptions: { label: string; from?: string; to?: string }[] = [
    { label: "Thời gian tạo (Tất cả)" },
    { label: "7 ngày qua" },
    { label: "30 ngày qua" },
    { label: "Học kỳ này (2025-2026)" },
    { label: "Năm học 2023 - 2024" },
  ];

  const isFiltered =
    Boolean(filter.query) ||
    filter.role !== "all" ||
    filter.status !== "all" ||
    filter.department !== "all" ||
    dateLabel !== "Thời gian tạo";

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
            className="pl-9 h-9 text-xs bg-[#F8FAFC] dark:bg-[#071326] border-[#E3ECF8] dark:border-[#253B5B] rounded-lg text-[#07164F] dark:text-white placeholder:text-[#667DAA] dark:placeholder:text-[#9CB1D3] focus-visible:ring-1 focus-visible:ring-[#0866F5]"
          />
        </div>

        {/* Filter 1: Vai trò */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 text-xs font-normal border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#07164F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5"
            >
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
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 text-xs font-normal border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#07164F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5"
            >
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
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 text-xs font-normal border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#07164F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5 max-w-[200px]"
            >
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
            {MOCK_DEPARTMENTS.map((dept) => (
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
            <Button
              variant="outline"
              size="sm"
              className="h-9 px-3 text-xs font-normal border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#07164F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-[#667DAA] dark:text-[#9CB1D3]" />
              <span>{dateLabel}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48 text-xs">
            {dateOptions.map((opt, i) => (
              <DropdownMenuItem
                key={i}
                onClick={() => setDateLabel(opt.label.replace(" (Tất cả)", ""))}
                className="cursor-pointer"
              >
                {opt.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Filter 5: Bộ lọc nâng cao / Reset */}
        <div className="ml-auto flex items-center gap-2">
          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateLabel("Thời gian tạo");
                onResetFilter();
              }}
              className="h-9 px-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đặt lại</span>
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            className="h-9 px-3 text-xs font-medium border-[#E3ECF8] dark:border-[#253B5B] bg-[#F8FAFC] dark:bg-[#071326] text-[#07164F] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center gap-1.5"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#0866F5]" />
            <span>Bộ lọc nâng cao</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
