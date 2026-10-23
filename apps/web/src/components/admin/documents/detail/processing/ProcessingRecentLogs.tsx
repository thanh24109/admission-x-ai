"use client";

import React from "react";
import { Terminal, ArrowRight, CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";
import { ProcessingLogItem, ProcessingLogLevel } from "@/types/documentProcessing";

interface ProcessingRecentLogsProps {
  logs: ProcessingLogItem[];
  onViewAllLogs: () => void;
}

export function ProcessingRecentLogs({
  logs,
  onViewAllLogs,
}: ProcessingRecentLogsProps) {
  const recentLogs = logs.slice(0, 5);

  const getLevelBadge = (level: ProcessingLogLevel) => {
    switch (level) {
      case "SUCCESS":
        return (
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            SUCCESS
          </span>
        );
      case "ERROR":
        return (
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            ERROR
          </span>
        );
      case "WARNING":
        return (
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            WARN
          </span>
        );
      case "INFO":
      default:
        return (
          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300">
            INFO
          </span>
        );
    }
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
            <Terminal className="w-4 h-4" />
          </div>
          <h3 className="font-extrabold text-sm sm:text-base text-[#07164F] dark:text-white">
            Nhật ký gần đây
          </h3>
        </div>
        <button
          type="button"
          onClick={onViewAllLogs}
          className="text-xs font-semibold text-[#0866F5] dark:text-[#238BFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      <div className="space-y-2.5">
        {recentLogs.map((log) => (
          <div
            key={log.id}
            className="p-2.5 rounded-xl bg-slate-50/70 dark:bg-[#0c1c38]/60 border border-slate-100 dark:border-slate-800/60 text-xs space-y-1 transition-colors hover:bg-slate-50 dark:hover:bg-[#0c1c38]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-slate-400">
                  {log.timestamp}
                </span>
                <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] font-medium">
                  • {log.stage}
                </span>
              </div>
              <div>{getLevelBadge(log.level)}</div>
            </div>

            <p className="text-slate-700 dark:text-slate-200 text-[11px] leading-relaxed break-words">
              {log.message}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
