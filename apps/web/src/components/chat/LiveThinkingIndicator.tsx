"use client";

import React, { useEffect, useState } from "react";
import { Bot, Brain, Sparkles } from "lucide-react";

interface ThoughtLog {
  tag: string;
  text: string;
  highlight?: boolean;
}

interface LiveThinkingIndicatorProps {
  currentQuestion?: string;
}

export function LiveThinkingIndicator({ currentQuestion }: LiveThinkingIndicatorProps) {
  const [visibleCount, setVisibleCount] = useState(1);

  const querySnippet = currentQuestion?.trim()
    ? `"${currentQuestion.trim().slice(0, 42)}${currentQuestion.trim().length > 42 ? "..." : ""}"`
    : "câu hỏi của bạn";

  const liveThoughts: ThoughtLog[] = [
    {
      tag: "Phân tích câu hỏi",
      text: `Tiếp nhận cú pháp & nhận diện thực thể: ${querySnippet}...`,
    },
    {
      tag: "PhoBERT Router",
      text: "Định tuyến ngữ nghĩa, phân loại ý định tra cứu (Single-step / Multi-step / Quy chế)...",
      highlight: true,
    },
    {
      tag: "Kho tri thức số",
      text: "Truy vấn cơ sở dữ liệu quy chế đào tạo, học bổng & thủ tục học vụ chính thức EPU...",
    },
    {
      tag: "Kiểm chứng & Tổng hợp",
      text: "Rà soát căn cứ pháp lý, đối chiếu điều khoản và soạn thảo phản hồi chuẩn xác...",
      highlight: true,
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setVisibleCount((prev) => (prev < liveThoughts.length ? prev + 1 : prev));
    }, 950);
    return () => clearInterval(timer);
  }, [liveThoughts.length]);

  const activeLogs = liveThoughts.slice(0, visibleCount);

  return (
    <div className="flex items-start gap-3.5 max-w-3xl animate-in fade-in duration-200">
      {/* Bot Avatar */}
      <div className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] shrink-0 shadow-2xs mt-0.5">
        <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
      </div>

      {/* Live Agent Thought Stream Box */}
      <div className="flex flex-col min-w-0 flex-1 space-y-2">
        <div className="rounded-2xl rounded-tl-xs bg-[#F8FAFD] dark:bg-[#0A162B] border border-[#D5E4FA] dark:border-[#1E3A66] shadow-2xs overflow-hidden">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-white/80 dark:bg-[#0C1B35]/90 border-b border-[#E3ECF8] dark:border-[#1E3250]">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center w-5 h-5 rounded-md bg-[#EBF3FE] dark:bg-[#172E54] text-[#0866F5] dark:text-[#3B82F6]">
                <Brain className="w-3.5 h-3.5 animate-pulse" />
              </div>
              <span className="text-xs font-bold text-[#07164F] dark:text-white">
                Trợ lý Ebot đang thực thi suy luận...
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EBF3FE] dark:bg-[#152E54] text-[#0866F5] dark:text-[#3B82F6]">
                <Sparkles className="w-2.5 h-2.5 animate-spin" />
                ReAct Agent • PhoBERT
              </span>
            </div>
          </div>

          {/* Thought Stream Log Lines */}
          <div className="p-3 sm:p-4 space-y-2 font-mono text-[11px] sm:text-xs">
            {activeLogs.map((log, idx) => {
              const isLatest = idx === activeLogs.length - 1;
              return (
                <div
                  key={idx}
                  className="flex items-start gap-2 leading-relaxed animate-in fade-in slide-in-from-top-1 duration-200"
                >
                  <span className="px-1.5 py-0.2 rounded bg-[#E2EBF9] dark:bg-[#172D4D] text-[#0866F5] dark:text-[#60A5FA] text-[10px] font-bold shrink-0 mt-0.5">
                    {log.tag}
                  </span>
                  <span
                    className={`flex-1 break-words ${
                      log.highlight
                        ? "text-[#07164F] dark:text-white font-semibold"
                        : "text-[#475569] dark:text-[#94A3B8]"
                    }`}
                  >
                    {log.text}
                    {isLatest && (
                      <span className="inline-block w-1.5 h-3.5 ml-1 bg-[#0866F5] dark:bg-[#3B82F6] animate-pulse align-middle" />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
