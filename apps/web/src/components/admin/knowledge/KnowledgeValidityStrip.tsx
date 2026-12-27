"use client";

import React from "react";
import { MessagesSquare } from "lucide-react";
import { DocumentValidityValue, KnowledgeStatsData } from "@/types/knowledgeDocument";
import { cn } from "@/lib/utils";

interface KnowledgeValidityStripProps {
  stats: KnowledgeStatsData;
  /** Validity filter of the table ("all" or a value). */
  active: string;
  onSelect: (validity: string) => void;
}

const PARTS: { value: DocumentValidityValue; label: string; dot: string; note: string }[] = [
  { value: "in_force", label: "Còn hiệu lực", dot: "bg-emerald-500", note: "Được tìm kiếm" },
  { value: "transitional", label: "Chuyển tiếp", dot: "bg-sky-500", note: "Áp dụng cho một số khóa" },
  { value: "to_verify", label: "Cần kiểm tra", dot: "bg-amber-400", note: "Trả lời kèm lưu ý" },
  { value: "superseded", label: "Hết hiệu lực", dot: "bg-slate-400", note: "Không được tìm kiếm" },
];

/** Documents by validity (docs/rag-epu/PLAN.md R3): what the chat answers from, and how. */
export function KnowledgeValidityStrip({ stats, active, onSelect }: KnowledgeValidityStripProps) {
  const counts = stats.byValidity;
  if (!counts || Object.keys(counts).length === 0) return null;
  return (
    <section
      aria-label="Tài liệu theo hiệu lực"
      className="flex flex-wrap items-stretch gap-2 rounded-2xl border border-[#E3ECF8] bg-white p-2 dark:border-[#1E3250] dark:bg-[#0A1730]"
    >
      {stats.serving !== undefined && (
        <div className="flex items-center gap-2.5 rounded-xl bg-[#EBF3FE] px-3.5 py-2 dark:bg-[#122A4E]">
          <MessagesSquare className="h-4 w-4 text-[#0866F5]" aria-hidden />
          <div className="leading-tight">
            <p className="text-sm font-bold text-[#07164F] dark:text-white">
              {stats.serving}/{stats.total}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Đang phục vụ chat</p>
          </div>
        </div>
      )}
      {PARTS.map((part) => {
        const selected = active === part.value;
        return (
          <button
            key={part.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(selected ? "all" : part.value)}
            className={cn(
              "flex min-w-[150px] flex-1 items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer",
              selected
                ? "border-[#0866F5]/50 bg-[#F3F8FF] dark:bg-[#12223C]"
                : "border-transparent hover:bg-slate-50 dark:hover:bg-[#12223C]"
            )}
          >
            <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", part.dot)} aria-hidden />
            <span className="leading-tight">
              <span className="block text-sm font-semibold text-[#07164F] dark:text-white">
                {part.label} · {counts[part.value] ?? 0}
              </span>
              <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">{part.note}</span>
            </span>
          </button>
        );
      })}
    </section>
  );
}
