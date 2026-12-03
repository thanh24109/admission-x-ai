"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  RotateCw,
  ChevronRight,
  Headphones,
  ArrowRight,
  FileText,
  X,
} from "lucide-react";
import { ChatCitation } from "@/types/chat";
import { suggestionPage } from "@/lib/chatConversations";
import { cn } from "@/lib/utils";

interface AcademicCitationPanelProps {
  /** Source the user clicked in an answer; nothing is shown until then. */
  selectedCitation?: ChatCitation | null;
  /** Sources of the answer the selected one belongs to. */
  citationsCount?: number;
  /** Published FAQ questions; the section is hidden when there are none. */
  suggestions?: string[];
  onSelectQuestion: (question: string) => void;
  /** Hides the source again. */
  onClearCitation?: () => void;
  onCloseMobile?: () => void;
  /** Shown first (the admin chat puts its flow graph here). */
  topSlot?: React.ReactNode;
  className?: string;
}

export function AcademicCitationPanel({
  selectedCitation = null,
  citationsCount = 0,
  suggestions = [],
  onSelectQuestion,
  onClearCitation,
  onCloseMobile,
  topSlot,
  className = "",
}: AcademicCitationPanelProps) {
  const [suggestionSetIdx, setSuggestionSetIdx] = useState(0);

  const currentQuestions = suggestionPage(suggestions, suggestionSetIdx);

  const handleRotateSuggestions = () => {
    setSuggestionSetIdx((prev) => prev + 1);
  };

  const citation = selectedCitation;
  const isPdf = citation?.fileType === "pdf";
  const isDoc = citation?.fileType === "docx";

  return (
    <div
      className={cn(
        "flex flex-col h-full bg-white dark:bg-[#0A1730] border-l border-[#E3ECF8] dark:border-[#1E3250] overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-5",
        className
      )}
    >
      {/* Mobile Header with close button */}
      {onCloseMobile && (
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 xl:hidden">
          <span className="text-xs font-bold text-[#07164F] dark:text-white uppercase tracking-wider">
            {citation ? "Nguồn trích dẫn & gợi ý" : "Câu hỏi gợi ý"}
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {topSlot}

      {/* ========================================================= */}
      {/* Section A: Nguồn trích dẫn — only after the user clicks a */}
      {/* source of an answer                                       */}
      {/* ========================================================= */}
      {citation && (
        <section className="space-y-3 animate-in fade-in duration-150" aria-label="Nguồn trích dẫn">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white">Nguồn trích dẫn</h2>
            <div className="flex items-center gap-1.5">
              {citationsCount > 1 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF3FE] text-[#0866F5] dark:bg-[#122A4E] dark:text-[#3B82F6]">
                  {citationsCount} nguồn
                </span>
              )}
              {onClearCitation && (
                <button
                  type="button"
                  onClick={onClearCitation}
                  aria-label="Ẩn nguồn trích dẫn"
                  title="Ẩn nguồn trích dẫn"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Selected Document Card */}
          <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#12223C] border border-[#E3ECF8] dark:border-[#1E3250]">
            {isPdf ? (
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#EF4444] text-white font-bold text-[10px] uppercase shrink-0 shadow-2xs mt-0.5">
                PDF
              </div>
            ) : isDoc ? (
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#0866F5] text-white font-bold text-[10px] uppercase shrink-0 shadow-2xs mt-0.5">
                DOCX
              </div>
            ) : (
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0866F5] shrink-0 mt-0.5">
                <FileText className="w-4 h-4" />
              </div>
            )}
            <div className="flex flex-col min-w-0 flex-1">
              <h3 className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white">{citation.title}</h3>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">{citation.source}</p>
              {citation.url && citation.isAllowedDestination && (
                <a
                  href={citation.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 text-[11px] font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline"
                >
                  Mở trang nguồn
                </a>
              )}
              {(citation.issuingYear || citation.effectivePeriod) && (
                <p className="text-[10px] text-[#94A3B8] dark:text-slate-400 mt-0.5">
                  {[citation.issuingYear, citation.effectivePeriod].filter(Boolean).join(" • ")}
                </p>
              )}
            </div>
          </div>

          {(citation.page || citation.relevanceScore !== undefined) && (
            <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
              {citation.page && (
                <span className="px-2 py-0.5 rounded-md bg-[#EBF3FE] text-[#0866F5] dark:bg-[#122A4E] dark:text-[#3B82F6]">
                  {citation.page}
                </span>
              )}
              {citation.relevanceScore !== undefined && (
                <span
                  className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  title="Mức gần nghĩa giữa câu hỏi và đoạn nguồn"
                >
                  Liên quan {citation.relevanceScore}%
                </span>
              )}
            </div>
          )}

          {/* Retrieved passage */}
          <div className="p-3.5 rounded-r-xl bg-[#F5F8FD] dark:bg-[#0E1B33] border-y border-r border-[#E3ECF8] dark:border-[#1E3250] border-l-4 border-l-[#0866F5] text-xs leading-relaxed text-[#07164F] dark:text-slate-100 shadow-2xs">
            {citation.excerpt ? (
              <div className="whitespace-pre-line text-[11.5px] sm:text-xs max-h-[420px] overflow-y-auto">
                {citation.excerpt}
              </div>
            ) : (
              <p className="text-[#64748B] dark:text-[#94A3B8] italic">Nguồn này không kèm trích đoạn.</p>
            )}
          </div>
        </section>
      )}

      {/* ========================================================= */}
      {/* Section C: Câu hỏi gợi ý                                   */}
      {/* ========================================================= */}
      {currentQuestions.length > 0 && (
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#07164F] dark:text-white">
            Câu hỏi thường gặp
          </h3>
          {suggestions.length > currentQuestions.length && (
          <button
            type="button"
            onClick={handleRotateSuggestions}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            <span>Đổi gợi ý</span>
          </button>
          )}
        </div>

        {/* Suggested Questions List */}
        <div className="space-y-1.5">
          {currentQuestions.map((q, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectQuestion(q)}
              className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFD] dark:bg-[#12223C] border border-[#EBF2FA] dark:border-[#1E3250] hover:border-[#0866F5]/40 hover:bg-[#EBF3FE] dark:hover:bg-[#172D4D] text-left text-xs font-medium text-[#07164F] dark:text-slate-200 transition-all group cursor-pointer"
            >
              <span className="truncate pr-2 group-hover:text-[#0866F5] transition-colors">
                {q}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0 group-hover:text-[#0866F5] group-hover:translate-x-0.5 transition-all" />
            </button>
          ))}
        </div>
      </div>
      )}

      {/* ========================================================= */}
      {/* Section D: Cần hỗ trợ thêm? Card                           */}
      {/* ========================================================= */}
      <div className="pt-2">
        <Link
          href="/candidate/support"
          className="flex items-center justify-between p-3.5 rounded-2xl bg-[#EBF3FE] dark:bg-[#122A4E] border border-[#D5E4F8] dark:border-[#1E365E] hover:border-[#0866F5]/50 transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-full bg-white dark:bg-[#1C3660] text-[#0866F5] dark:text-[#3B82F6] shrink-0 shadow-2xs">
              <Headphones className="w-4 h-4" />
            </div>
            <div className="flex flex-col text-left">
              <span className="text-xs font-bold text-[#07164F] dark:text-white leading-tight">
                Cần hỗ trợ thêm?
              </span>
              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-tight mt-0.5">
                Gửi yêu cầu đến Phòng Đào tạo
              </span>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[#0866F5] dark:text-[#3B82F6] transition-transform group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}
