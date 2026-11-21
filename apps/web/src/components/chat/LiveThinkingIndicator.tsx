"use client";

import React, { useEffect, useState } from "react";
import { Bot, Brain, Terminal, Sparkles } from "lucide-react";

interface ThoughtLog {
  tag: string;
  text: string;
  highlight?: boolean;
}

const LIVE_THOUGHT_STREAM: ThoughtLog[] = [
  {
    tag: "Phân tích câu hỏi",
    text: "Phân tách các điều kiện trong câu hỏi người dùng: [Học lực: Xuất sắc] và [Điểm rèn luyện: < 65]...",
  },
  {
    tag: "PhoBERT Router",
    text: "Mô hình nhận diện ý định multi_step_retrieval (Độ tin cậy 88%) -> Khởi tạo Tác tử học vụ đa bước...",
    highlight: true,
  },
  {
    tag: "search_documents",
    text: 'Thực thi công cụ tra cứu: query="học bổng khuyến khích học tập điều kiện", top_k=5...',
  },
  {
    tag: "get_document_section",
    text: "Đọc sâu toàn văn: '[Mẫu] Quy định xét, cấp học bổng khuyến khích học tập' -> Điều 4 (Tiêu chuẩn điểm rèn luyện)...",
  },
  {
    tag: "Suy luận logic",
    text: "Đối chiếu quy chế: Điểm rèn luyện < 65 thuộc loại Trung bình/Yếu -> Không đủ điều kiện theo Điều 4 dù học lực đạt Xuất sắc...",
    highlight: true,
  },
  {
    tag: "Kiểm chứng",
    text: "Xác thực trích dẫn nguồn [4], [6] từ văn bản pháp lý chính thức EPU và soạn thảo phản hồi...",
  },
];

export function LiveThinkingIndicator() {
  const [visibleCount, setVisibleCount] = useState(1);

  useEffect(() => {
    const timer = setInterval(() => {
      setVisibleCount((prev) => (prev < LIVE_THOUGHT_STREAM.length ? prev + 1 : prev));
    }, 1100);
    return () => clearInterval(timer);
  }, []);

  const activeLogs = LIVE_THOUGHT_STREAM.slice(0, visibleCount);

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
