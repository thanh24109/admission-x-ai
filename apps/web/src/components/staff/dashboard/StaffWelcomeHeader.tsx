"use client";

import React, { useState } from "react";
import { Calendar, ChevronDown, Check } from "lucide-react";
import { useMockAuth } from "@/lib/mockAuth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface StaffWelcomeHeaderProps {
  userName?: string;
}

export function StaffWelcomeHeader({
  userName = "Nguyễn Văn A",
}: StaffWelcomeHeaderProps) {
  const { isMock, user } = useMockAuth();
  const displayName = isMock && user ? user.name : userName;
  const [selectedSemester, setSelectedSemester] = useState(
    "Học kỳ 2 - Năm học 2025-2026"
  );

  const semesters = [
    "Học kỳ 2 - Năm học 2025-2026",
    "Học kỳ 1 - Năm học 2025-2026",
    "Học kỳ hè - Năm học 2024-2025",
  ];

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2">
      {/* Left: Heading & Description */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white flex items-center gap-2">
          <span>Chào mừng trở lại, {displayName}</span>
          <span className="text-2xl animate-wave">👋</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          Quản lý, kiểm duyệt và hỗ trợ tài liệu học vụ, chương trình đào tạo và
          giải đáp thắc mắc cho sinh viên.
        </p>
      </div>

      {/* Right: Active Semester Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-white dark:bg-[#0E1E38] border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs transition-all text-left group cursor-pointer shrink-0 self-start md:self-auto"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0866D9] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4 stroke-[2]" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] text-slate-400 font-medium leading-none">
                Học kỳ hiện tại
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-1 leading-tight">
                {selectedSemester}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 transition-transform ml-1" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 p-1.5 text-xs">
          {semesters.map((s) => (
            <DropdownMenuItem
              key={s}
              onClick={() => setSelectedSemester(s)}
              className="flex items-center justify-between py-2 cursor-pointer"
            >
              <span
                className={
                  selectedSemester === s
                    ? "font-semibold text-[#0866D9] dark:text-blue-400"
                    : "text-slate-700 dark:text-slate-300"
                }
              >
                {s}
              </span>
              {selectedSemester === s && (
                <Check className="w-3.5 h-3.5 text-[#0866D9] dark:text-blue-400" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
