"use client";

import React, { useState } from "react";
import { Terminal, Filter, Search, Download, CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";
import { ProcessingLogItem, ProcessingLogLevel } from "@/types/documentProcessing";

interface DocumentLogsTabProps {
  logs: ProcessingLogItem[];
}

export function DocumentLogsTab({ logs }: DocumentLogsTabProps) {
  const [levelFilter, setLevelFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredLogs = logs.filter((log) => {
    if (levelFilter !== "ALL" && log.level !== levelFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        log.message.toLowerCase().includes(q) ||
        log.stage.toLowerCase().includes(q) ||
        log.timestamp.includes(q)
      );
    }
    return true;
  });

  const getLevelBadge = (level: ProcessingLogLevel) => {
    switch (level) {
      case "SUCCESS":
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            SUCCESS
          </span>
        );
      case "ERROR":
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            ERROR
          </span>
        );
      case "WARNING":
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            WARNING
          </span>
        );
      case "INFO":
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300">
            INFO
          </span>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800/80 pb-4">
        <div>
          <h3 className="font-extrabold text-base text-[#07164F] dark:text-white">
            Nhật ký xử lý hệ thống (Processing Logs)
          </h3>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
            Lịch sử chi tiết các sự kiện diễn ra trong quá trình parser, chunking và vector embedding
          </p>
        </div>

        {/* Filter buttons */}
        <div className="flex items-center gap-1 text-xs">
          {["ALL", "INFO", "SUCCESS", "WARNING", "ERROR"].map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                levelFilter === lvl
                  ? "bg-[#0866F5] text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Logs Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#0c1c38] border-b border-slate-200 dark:border-slate-800 text-[#64748B] dark:text-[#94A3B8]">
              <th className="py-2.5 px-4 font-semibold w-24">Thời gian</th>
              <th className="py-2.5 px-4 font-semibold w-24">Giai đoạn</th>
              <th className="py-2.5 px-4 font-semibold w-24">Mức độ</th>
              <th className="py-2.5 px-4 font-semibold">Nội dung thông điệp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono text-[11px]">
            {filteredLogs.map((log) => (
              <tr
                key={log.id}
                className="hover:bg-slate-50/60 dark:hover:bg-[#0c1c38]/40 transition-colors"
              >
                <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                  {log.timestamp}
                </td>
                <td className="py-2.5 px-4 text-[#07164F] dark:text-white font-sans font-medium whitespace-nowrap">
                  {log.stage}
                </td>
                <td className="py-2.5 px-4 whitespace-nowrap font-sans">
                  {getLevelBadge(log.level)}
                </td>
                <td className="py-2.5 px-4 text-slate-800 dark:text-slate-200 font-sans leading-relaxed">
                  {log.message}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
