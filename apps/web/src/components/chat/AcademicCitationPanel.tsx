"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  RotateCw,
  ChevronRight,
  Headphones,
  ArrowRight,
  ExternalLink,
  FileText,
  X,
} from "lucide-react";
import { ChatCitation } from "@/types/chat";
import {
  academicReferenceCitations,
  academicSuggestedQuestionSets,
} from "@/data/chatMockData";

interface AcademicCitationPanelProps {
  selectedCitation?: ChatCitation;
  citationsCount?: number;
  onSelectQuestion: (question: string) => void;
  onCloseMobile?: () => void;
  className?: string;
}

export function AcademicCitationPanel({
  selectedCitation,
  citationsCount = 3,
  onSelectQuestion,
  onCloseMobile,
  className = "",
}: AcademicCitationPanelProps) {
  const [activeTab, setActiveTab] = useState<"page" | "relevance" | "chunk">("page");
  const [suggestionSetIdx, setSuggestionSetIdx] = useState(0);

  // Fallback to default reference citation if none selected
  const citation: ChatCitation = selectedCitation || academicReferenceCitations[0];

  const currentQuestions =
    academicSuggestedQuestionSets[
      suggestionSetIdx % academicSuggestedQuestionSets.length
    ] || academicSuggestedQuestionSets[0];

  const handleRotateSuggestions = () => {
    setSuggestionSetIdx((prev) => prev + 1);
  };

  const isPdf = citation.fileType === "pdf";
  const isDoc = citation.fileType === "docx";

  const pageLabel = citation.page || "Trang 1";
  const relevanceLabel = citation.relevanceScore
    ? `Liên quan ${citation.relevanceScore}%`
    : "Liên quan 79%";
  const chunkLabel = citation.chunkId || "Đoạn #73";

  return (
    <div
      className={`flex flex-col h-full bg-white dark:bg-[#0A1730] border-l border-[#E3ECF8] dark:border-[#1E3250] overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-5 ${className}`}
    >
      {/* Mobile Header with close button */}
      {onCloseMobile && (
        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 xl:hidden">
          <span className="text-xs font-bold text-[#07164F] dark:text-white uppercase tracking-wider">
            Nguồn trích dẫn & gợi ý
          </span>
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* Section A: Nguồn trích dẫn                                 */}
      {/* ========================================================= */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#07164F] dark:text-white">
            Nguồn trích dẫn
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF3FE] text-[#0866F5] dark:bg-[#122A4E] dark:text-[#3B82F6]">
            {citationsCount} tài liệu liên quan
          </span>
        </div>

        {/* Selected Document Card */}
        <div className="flex items-start gap-3 p-3 rounded-xl bg-[#F8FAFD] dark:bg-[#12223C] border border-[#E3ECF8] dark:border-[#1E3250]">
          {/* File icon */}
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
            <h3 className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white truncate">
              {citation.title}
            </h3>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
              {citation.issuingOrg || citation.source}
            </p>
            <p className="text-[10px] text-[#94A3B8] dark:text-slate-400 mt-0.5">
              {citation.issuingYear || "Ban hành năm 2023"} •{" "}
              {citation.effectivePeriod || "Hiệu lực: 2023–nay"}
            </p>
          </div>
        </div>

        {/* ========================================================= */}
        {/* Section B: Citation Tabs & Excerpt Box                   */}
        {/* ========================================================= */}
        <div className="space-y-2 pt-1">
          {/* Tabs row */}
          <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("page")}
              className={`pb-2 font-semibold transition-colors relative cursor-pointer ${
                activeTab === "page"
                  ? "text-[#0866F5] dark:text-[#3B82F6]"
                  : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white"
              }`}
            >
              <span>{pageLabel}</span>
              {activeTab === "page" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0866F5] dark:bg-[#3B82F6]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("relevance")}
              className={`pb-2 font-semibold transition-colors relative cursor-pointer ${
                activeTab === "relevance"
                  ? "text-[#0866F5] dark:text-[#3B82F6]"
                  : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white"
              }`}
            >
              <span>{relevanceLabel}</span>
              {activeTab === "relevance" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0866F5] dark:bg-[#3B82F6]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("chunk")}
              className={`pb-2 font-semibold transition-colors relative cursor-pointer ${
                activeTab === "chunk"
                  ? "text-[#0866F5] dark:text-[#3B82F6]"
                  : "text-[#64748B] dark:text-[#94A3B8] hover:text-[#07164F] dark:hover:text-white"
              }`}
            >
              <span>{chunkLabel}</span>
              {activeTab === "chunk" && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#0866F5] dark:bg-[#3B82F6]" />
              )}
            </button>
          </div>

          {/* Highlighted Excerpt Box */}
          <div className="p-3.5 rounded-r-xl bg-[#F5F8FD] dark:bg-[#0E1B33] border-y border-r border-[#E3ECF8] dark:border-[#1E3250] border-l-4 border-l-[#0866F5] text-xs leading-relaxed text-[#07164F] dark:text-slate-100 space-y-1.5 shadow-2xs">
            {citation.excerpt ? (
              <div className="whitespace-pre-line text-[11.5px] sm:text-xs">
                {citation.excerpt}
              </div>
            ) : (
              <p className="text-[#64748B] dark:text-[#94A3B8] italic">
                Chưa có trích đoạn chi tiết cho mục này.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* Section C: Câu hỏi gợi ý                                   */}
      {/* ========================================================= */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#07164F] dark:text-white">
            Câu hỏi gợi ý
          </h3>
          <button
            type="button"
            onClick={handleRotateSuggestions}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline cursor-pointer"
          >
            <RotateCw className="w-3 h-3" />
            <span>Đổi gợi ý</span>
          </button>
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
