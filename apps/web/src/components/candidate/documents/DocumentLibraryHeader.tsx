"use client";

import React from "react";
import { Search, FileText } from "lucide-react";

export function DocumentLibraryHeader({ total }: { total?: number }) {
  return (
    <div className="flex items-center justify-between gap-6 pb-6 border-b border-[#E3ECF8] dark:border-[#1E3250]">
      {/* 1. Left: Eyebrow, Title & Subtitle */}
      <div className="flex-1 max-w-3xl">
        <span className="text-[11px] font-bold tracking-widest text-[#0866F5] dark:text-[#3B82F6] uppercase">
          THƯ VIỆN
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#07164F] dark:text-white tracking-tight mt-1">
          Tài liệu học vụ đã công bố
        </h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] leading-relaxed mt-2">
          Quy chế, quy định, hướng dẫn và biểu mẫu của Nhà trường đăng trên cổng thông tin sinh viên.
          Đây cũng là nguồn mà trợ lý AI dùng để trả lời
          {total ? ` (${total} tài liệu)` : ""}.
        </p>
      </div>

      {/* 2. Right: Soft Illustration (Document & Magnifying Glass) */}
      <div className="hidden md:flex items-center justify-center shrink-0 w-44 h-24 lg:w-56 lg:h-28 rounded-2xl bg-gradient-to-br from-[#EBF3FE] via-[#E2EEFE] to-[#D5E6FE] dark:from-[#0E1E38] dark:via-[#132A4E] dark:to-[#17325D] p-3 relative overflow-hidden select-none">
        {/* Subtle background glow */}
        <div className="absolute -right-4 -bottom-4 w-24 h-24 rounded-full bg-blue-400/20 blur-xl pointer-events-none" />

        {/* Small floating document card in back */}
        <div className="absolute left-4 top-3 w-16 h-20 rounded-xl bg-white/70 dark:bg-[#1A335C]/80 border border-blue-200/50 dark:border-blue-700/30 p-2 shadow-xs -rotate-6 transition-transform">
          <div className="w-6 h-1.5 rounded-full bg-blue-300 dark:bg-blue-600 mb-1.5" />
          <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mb-1" />
          <div className="w-8 h-1 rounded-full bg-slate-200 dark:bg-slate-700 mb-1" />
          <div className="w-6 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>

        {/* Main prominent document card in front */}
        <div className="relative z-10 w-24 h-20 rounded-xl bg-white dark:bg-[#102444] border border-[#CDE1F8] dark:border-[#1E3D6B] p-2.5 shadow-md flex flex-col justify-between ml-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-[#0866F5]" />
              <div className="w-10 h-1.5 rounded-full bg-[#0866F5]/40" />
            </div>
            <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
            <div className="w-14 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
          </div>

          <div className="flex justify-end">
            <div className="w-8 h-1.5 rounded-full bg-blue-100 dark:bg-blue-900/60" />
          </div>
        </div>

        {/* Floating Magnifying Glass overlay */}
        <div className="absolute right-4 bottom-2 z-20 w-11 h-11 rounded-full bg-gradient-to-tr from-[#0866F5] to-[#3B82F6] flex items-center justify-center text-white shadow-lg ring-4 ring-white/80 dark:ring-[#0A1730]">
          <Search className="w-5 h-5 stroke-[2.5]" />
        </div>
      </div>
    </div>
  );
}
