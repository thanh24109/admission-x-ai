"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Sparkles, SendHorizonal, FileText, HelpCircle, ArrowRight } from "lucide-react";
import { heroSuggestedQuestionsMock } from "@/data/academicDashboardMock";

export function AcademicAIHero() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeChipId, setActiveChipId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    // Navigate to candidate chat workspace with prefilled question
    router.push(`/candidate/chat?q=${encodeURIComponent(trimmed)}`);
  };

  const handleChipClick = (chip: (typeof heroSuggestedQuestionsMock)[0]) => {
    setQuery(chip.question);
    setActiveChipId(chip.id);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#EBF3FE] via-[#F3F7FD] to-white dark:from-[#0E2042] dark:via-[#0A1730] dark:to-[#071328] border border-[#D0E2FF] dark:border-[#1E3A66] shadow-sm p-6 sm:p-7 lg:p-8">
      {/* Decorative ambient background glows */}
      <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-blue-400/15 dark:bg-blue-600/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-indigo-400/15 dark:bg-indigo-600/10 blur-3xl pointer-events-none" />

      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left Column: Heading, description, search bar, chips */}
        <div className="md:col-span-7 lg:col-span-8 flex flex-col justify-between space-y-5">
          {/* Badge & Headings */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0866F5]/10 dark:bg-[#0866F5]/20 text-[#0866F5] dark:text-[#3B82F6] border border-[#0866F5]/20">
              <Sparkles className="w-3.5 h-3.5 text-[#0866F5] dark:text-[#3B82F6]" />
              <span>Hỏi đáp tài liệu học vụ</span>
            </div>

            <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-black text-[#07164F] dark:text-white tracking-tight leading-tight">
              Tra cứu tài liệu học vụ{" "}
              <span className="text-[#0866F5] dark:text-[#3B82F6] underline decoration-blue-300 dark:decoration-blue-700 decoration-wavy decoration-2">
                bằng AI
              </span>
            </h2>

            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed max-w-xl">
              Đặt câu hỏi tự nhiên để tìm thông tin chính xác từ các tài liệu học vụ của Trường Đại học Điện lực.
            </p>
          </div>

          {/* AI Search Bar */}
          <form
            onSubmit={handleSubmit}
            className="relative flex items-center w-full bg-white dark:bg-[#071328] border-2 border-[#CBD5E1] dark:border-[#1E3A66] rounded-2xl shadow-xs focus-within:border-[#0866F5] dark:focus-within:border-[#3B82F6] focus-within:ring-4 focus-within:ring-[#0866F5]/15 transition-all p-1.5 sm:p-2"
          >
            <div className="pl-3 pr-2 text-[#0866F5] dark:text-[#3B82F6] shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>

            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Ví dụ: "Quy chế đào tạo quy định thế nào về điều kiện tốt nghiệp?"'
              className="w-full bg-transparent px-2 py-2 text-xs sm:text-sm text-[#07164F] dark:text-white placeholder:text-[#94A3B8] focus:outline-none"
            />

            <button
              type="submit"
              disabled={!query.trim()}
              aria-label="Gửi câu hỏi tới AI"
              className="shrink-0 flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-[#0866F5] hover:bg-[#0756B5] active:bg-[#064796] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer"
            >
              <span className="hidden sm:inline">Hỏi AI</span>
              <SendHorizonal className="w-4 h-4" />
            </button>
          </form>

          {/* Suggested Question Chips */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] flex items-center gap-1">
              <HelpCircle className="w-3.5 h-3.5" />
              Gợi ý câu hỏi phổ biến:
            </span>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {heroSuggestedQuestionsMock.map((chip) => {
                const isSelected = activeChipId === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleChipClick(chip)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#0866F5] text-white shadow-xs"
                        : "bg-white/80 dark:bg-[#122A4E]/80 hover:bg-white dark:hover:bg-[#1A3A68] text-[#07164F] dark:text-slate-200 border border-[#D0E2FF] dark:border-[#1E3A8A]/40 hover:border-[#0866F5]/50 hover:shadow-2xs"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: AI Assistant Robot Illustration */}
        <div className="md:col-span-5 lg:col-span-4 flex justify-center items-center">
          <div className="relative w-56 h-56 sm:w-64 sm:h-64 lg:w-72 lg:h-72">
            {/* Robot Image Container */}
            <div className="w-full h-full relative rounded-2xl overflow-hidden shadow-lg border-2 border-white/80 dark:border-[#1E3250]">
              <Image
                src="/asset/academic-robot-assistant.jpg"
                alt="Trợ lý học vụ AI EPU"
                fill
                priority
                className="object-cover object-center transform hover:scale-105 transition-transform duration-500"
              />
            </div>

            {/* Floating Document Badge 1 */}
            <div className="absolute -top-2 -left-3 sm:-left-4 bg-white/95 dark:bg-[#0A1730]/95 backdrop-blur-xs border border-[#CBD5E1] dark:border-[#1E3250] rounded-xl px-2.5 py-1.5 shadow-md flex items-center gap-1.5 text-[11px] font-bold text-[#07164F] dark:text-white">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <FileText className="w-3.5 h-3.5 text-red-500" />
              <span>Quy chế 2025</span>
            </div>

            {/* Floating Document Badge 2 */}
            <div className="absolute -bottom-2 -right-2 sm:-right-3 bg-white/95 dark:bg-[#0A1730]/95 backdrop-blur-xs border border-[#CBD5E1] dark:border-[#1E3250] rounded-xl px-2.5 py-1.5 shadow-md flex items-center gap-1.5 text-[11px] font-bold text-[#07164F] dark:text-white">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Trích dẫn #Chính xác</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
