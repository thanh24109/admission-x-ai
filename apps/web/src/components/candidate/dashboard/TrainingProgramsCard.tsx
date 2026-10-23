"use client";

import React from "react";
import Link from "next/link";
import { BookOpen, ArrowRight, ChevronRight, GraduationCap } from "lucide-react";
import { trainingProgramsMock, TrainingProgramItem } from "@/data/academicDashboardMock";

interface TrainingProgramsCardProps {
  programs?: TrainingProgramItem[];
}

export function TrainingProgramsCard({
  programs = trainingProgramsMock,
}: TrainingProgramsCardProps) {
  return (
    <div className="flex flex-col justify-between h-full p-5 sm:p-6 bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200/60 dark:border-emerald-900/40">
              <BookOpen className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm sm:text-base text-[#07164F] dark:text-white">
              Chương trình đào tạo
            </h3>
          </div>
          <Link
            href="/candidate/chat?q=Danh sách các chương trình đào tạo đại học chính quy của EPU"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 transition-colors group"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Program Rows */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800/70 mt-1">
          {programs.map((program) => (
            <Link
              key={program.id}
              href={`/candidate/chat?q=${encodeURIComponent(program.query)}`}
              className="group flex items-center justify-between gap-3 py-3 px-1 hover:bg-[#F8FAFD] dark:hover:bg-[#122A4E]/40 rounded-xl transition-all"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-100 dark:border-emerald-900/30">
                  <GraduationCap className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-semibold text-[#07164F] dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 truncate transition-colors">
                    {program.name}
                  </h4>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                    Mã ngành: <span className="font-mono font-medium">{program.code}</span> | {program.faculty}
                  </p>
                </div>
              </div>

              <div className="shrink-0 p-1 rounded-lg text-[#94A3B8] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                <ChevronRight className="w-4 h-4" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
