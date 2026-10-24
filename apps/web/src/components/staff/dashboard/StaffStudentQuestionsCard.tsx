"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { STUDENT_QUESTIONS, StaffStudentQuestion } from "@/data/staffMockData";
import { cn } from "@/lib/utils";

const priorityStyleMap = {
  rose: "text-rose-600 dark:text-rose-400 font-semibold",
  amber: "text-amber-600 dark:text-amber-400 font-semibold",
  emerald: "text-emerald-600 dark:text-emerald-400 font-semibold",
};

export function StaffStudentQuestionsCard() {
  return (
    <div className="bg-white dark:bg-[#0D1C36] border border-slate-200/90 dark:border-slate-800/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Câu hỏi sinh viên cần xử lý
        </h2>
        <Link
          href="/staff/questions"
          className="text-xs font-semibold text-[#0866D9] dark:text-blue-400 hover:underline inline-flex items-center gap-1 group"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>

      {/* Questions list */}
      <div className="space-y-2.5">
        {STUDENT_QUESTIONS.map((q: StaffStudentQuestion) => (
          <Link
            key={q.id}
            href={`/staff/handovers`}
            className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
          >
            {/* Avatar & Content */}
            <div className="flex items-center gap-3 min-w-0 pr-2">
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white font-bold text-xs shadow-xs",
                  q.avatarColor
                )}
              >
                {q.studentInitials}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-[#0866D9] transition-colors">
                  {q.studentName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 max-w-[200px]">
                  {q.question}
                </div>
              </div>
            </div>

            {/* Priority & Timestamp */}
            <div className="text-right shrink-0">
              <div className={cn("text-[11px]", priorityStyleMap[q.priorityType])}>
                {q.priorityLabel}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {q.timeAgo}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
