"use client";

import React from "react";
import { Calendar, Sparkles } from "lucide-react";
import { studentProfileMock } from "@/data/academicDashboardMock";
import { useMockAuth } from "@/lib/mockAuth";

interface DashboardWelcomeHeaderProps {
  studentName?: string;
  semester?: string;
}

export function DashboardWelcomeHeader({
  studentName,
  semester = studentProfileMock.currentSemester,
}: DashboardWelcomeHeaderProps) {
  const { user } = useMockAuth();
  const displayName = studentName || user?.name || studentProfileMock.name;

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
      {/* Left: Greeting & Description */}
      <div className="space-y-1.5 max-w-3xl">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#07164F] dark:text-white tracking-tight">
            Chào {displayName} <span className="inline-block hover:rotate-12 transition-transform cursor-default select-none">👋</span>
          </h1>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] border border-[#CBD5E1]/60 dark:border-[#1E3A8A]/30">
            <Sparkles className="w-3 h-3" />
            Trợ lý học vụ
          </span>
        </div>
        <p className="text-sm sm:text-[15px] font-medium text-[#10203D] dark:text-slate-200">
          Chatbot AI hỗ trợ tra cứu và giải đáp các tài liệu học vụ của Trường Đại học Điện lực.
        </p>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
          Bạn có thể hỏi về quy chế đào tạo, chương trình học, học phần, học phí, học bổng, lịch học và nhiều tài liệu học vụ khác.
        </p>
      </div>

      {/* Right: Semester Selector Card */}
      <div className="shrink-0 self-start lg:self-center">
        <div className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs hover:border-[#0866F5]/40 transition-colors">
          <div className="w-10 h-10 rounded-xl bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] flex items-center justify-center shrink-0 border border-[#D0E2FF] dark:border-[#1E3A8A]/30">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <span className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#94A3B8]">
              Học kỳ hiện tại
            </span>
            <span className="block text-xs sm:text-sm font-bold text-[#07164F] dark:text-white">
              {semester}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
