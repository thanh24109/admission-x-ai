"use client";

import React from "react";
import { BarChart3, FileCheck, Layers, Cpu, Database } from "lucide-react";
import { ProcessingMetrics } from "@/types/documentProcessing";

interface ProcessingResultsCardProps {
  metrics: ProcessingMetrics;
  status: string;
}

export function ProcessingResultsCard({
  metrics,
  status,
}: ProcessingResultsCardProps) {
  const isFailed = status === "failed";

  const cards = [
    {
      id: "pages",
      label: "Trang trích xuất",
      value: `${metrics.extractedPages} / ${metrics.totalPages}`,
      sub: "Độ phủ text layer",
      icon: FileCheck,
      color: "text-blue-600 dark:text-blue-400",
      bg: "bg-blue-50 dark:bg-blue-950/40",
      border: "border-blue-100 dark:border-blue-900/30",
    },
    {
      id: "chunks",
      label: "Chunk đã tạo",
      value: metrics.chunkCount.toLocaleString("vi-VN"),
      sub: "512 tokens / chunk",
      icon: Layers,
      color: "text-purple-600 dark:text-purple-400",
      bg: "bg-purple-50 dark:bg-purple-950/40",
      border: "border-purple-100 dark:border-purple-900/30",
    },
    {
      id: "embedded",
      label: "Chunk embedded",
      value: metrics.embeddedChunkCount.toLocaleString("vi-VN"),
      sub: "text-embedding-3-small",
      icon: Cpu,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 dark:bg-emerald-950/40",
      border: "border-emerald-100 dark:border-emerald-900/30",
    },
    {
      id: "vectors",
      label: "Vector indexed",
      value: metrics.indexedVectorCount.toLocaleString("vi-VN"),
      sub: "pgvector HNSW",
      icon: Database,
      color: "text-indigo-600 dark:text-indigo-400",
      bg: "bg-indigo-50 dark:bg-indigo-950/40",
      border: "border-indigo-100 dark:border-indigo-900/30",
    },
  ];

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4 transition-colors">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <BarChart3 className="w-4 h-4" />
          </div>
          <h3 className="font-extrabold text-sm sm:text-base text-[#07164F] dark:text-white">
            Kết quả xử lý
          </h3>
        </div>
        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-medium">
          Chỉ số RAG
        </span>
      </div>

      {isFailed ? (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0c1c38] text-center text-xs text-slate-500">
          Chưa có kết quả do quá trình xử lý bị gián đoạn ở giai đoạn trích xuất.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.id}
                className={`p-3.5 rounded-xl border ${c.bg} ${c.border} flex flex-col justify-between space-y-2`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    {c.label}
                  </span>
                  <div className={`p-1 rounded-md ${c.color}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div>
                  <span className="text-xl font-extrabold font-mono text-[#07164F] dark:text-white tracking-tight block">
                    {c.value}
                  </span>
                  <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 block truncate">
                    {c.sub}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
