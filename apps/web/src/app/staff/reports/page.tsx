"use client";

import React from "react";
import { BarChart3, FileText, CheckCircle2, AlertTriangle, Users } from "lucide-react";
import { StaffProcessingTrendChart } from "@/components/staff/dashboard/StaffProcessingTrendChart";
import { StaffCategoryDonutChart } from "@/components/staff/dashboard/StaffCategoryDonutChart";

export default function StaffReportsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          Thống kê & Báo cáo học vụ
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Theo dõi tiến độ số hóa tài liệu, tỷ lệ duyệt và hiệu suất giải đáp học vụ trong học kỳ.
        </p>
      </div>

      {/* Summary KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0D1C36] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#0866D9] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Tỷ lệ công bố tài liệu</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              79,0% <span className="text-xs font-normal text-emerald-600">(98/124)</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D1C36] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Tỷ lệ trả lời câu hỏi</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              83,3% <span className="text-xs font-normal text-emerald-600">(15/18)</span>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0D1C36] p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Sinh viên được hỗ trợ</div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              2.846 <span className="text-xs font-normal text-slate-400">học kỳ này</span>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7">
          <StaffProcessingTrendChart />
        </div>
        <div className="lg:col-span-5">
          <StaffCategoryDonutChart />
        </div>
      </div>
    </div>
  );
}
