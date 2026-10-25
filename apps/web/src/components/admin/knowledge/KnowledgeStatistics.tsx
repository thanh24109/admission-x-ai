"use client";

import React from "react";
import { FileText, Database, Clock3, AlertTriangle, TrendingUp } from "lucide-react";
import { KnowledgeStatsData } from "@/types/knowledgeDocument";

interface KnowledgeStatisticsProps {
  stats: KnowledgeStatsData;
}

export function KnowledgeStatistics({ stats }: KnowledgeStatisticsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Card 1: Tổng tài liệu */}
      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between transition-colors">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Tổng tài liệu
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-[#07164F] dark:text-white tracking-tight">
              {stats.total.toLocaleString("vi-VN")}
            </span>
          </div>
          {stats.addedLast7Days > 0 ? (
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>+{stats.addedLast7Days.toLocaleString("vi-VN")} trong 7 ngày qua</span>
            </div>
          ) : (
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Chưa có tài liệu mới trong 7 ngày
            </p>
          )}
        </div>
        <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center shrink-0 text-[#0866F5] dark:text-blue-400">
          <FileText className="w-6 h-6" />
        </div>
      </div>

      {/* Card 2: Đã index */}
      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between transition-colors">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Đã index
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-[#07164F] dark:text-white tracking-tight">
              {stats.indexed.toLocaleString("vi-VN")}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
              {stats.indexedPercent}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            Sẵn sàng phục vụ RAG
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
          <Database className="w-6 h-6" />
        </div>
      </div>

      {/* Card 3: Chờ xử lý */}
      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between transition-colors">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Chờ xử lý
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-[#07164F] dark:text-white tracking-tight">
              {stats.pending.toLocaleString("vi-VN")}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            {stats.processing > 0
              ? `${stats.processing.toLocaleString("vi-VN")} tài liệu đang xử lý`
              : "Đang chờ đưa vào index"}
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400">
          <Clock3 className="w-6 h-6" />
        </div>
      </div>

      {/* Card 4: Có lỗi */}
      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-4 sm:p-5 shadow-xs flex items-center justify-between transition-colors">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            Có lỗi
          </p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold text-[#07164F] dark:text-white tracking-tight">
              {stats.failed.toLocaleString("vi-VN")}
            </span>
          </div>
          <p
            className={`text-[11px] ${
              stats.failed > 0
                ? "font-semibold text-rose-600 dark:text-rose-400"
                : "text-[#64748B] dark:text-[#94A3B8]"
            }`}
          >
            {stats.failed > 0 ? "Cần kiểm tra và xử lý lại" : "Không có tài liệu lỗi"}
          </p>
        </div>
        <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-100 dark:border-rose-900/40 flex items-center justify-center shrink-0 text-rose-600 dark:text-rose-400">
          <AlertTriangle className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
