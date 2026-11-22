"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Bot,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  FileText,
  ChevronRight,
} from "lucide-react";
import { ChatCitation, ChatMessage } from "@/types/chat";
import { useAuth } from "@/lib/authContext";
import { ChatReasoningAccordion } from "./ChatReasoningAccordion";
import { LiveThinkingIndicator } from "./LiveThinkingIndicator";
import { resolveReasoningTrace } from "@/lib/chatReasoning";
import { SAFE_STATIC_ERROR_MESSAGE } from "@/lib/chatClient";

interface AcademicChatMessageListProps {
  messages: ChatMessage[];
  isGenerating?: boolean;
  onSelectCitation?: (citation: ChatCitation) => void;
  onFeedback?: (messageId: string, type: "like" | "dislike") => void;
}

export function AcademicChatMessageList({
  messages,
  isGenerating = false,
  onSelectCitation,
  onFeedback,
}: AcademicChatMessageListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  const userName = user?.name || "Bạn";
  const userInitials = user?.name
    ? (() => {
        const parts = user.name.trim().split(/\s+/).filter(Boolean);
        if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      })()
    : "NA";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

  const handleCopy = (message: ChatMessage) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  /**
   * Parses structured academic responses with numbered badge blocks (e.g. "1 Title\nContent\n\n2 Title\nContent")
   * If response doesn't match this pattern, renders clean text.
   */
  const renderStructuredContent = (content: string) => {
    // Check if content has numbered points like "1 Quy định..." or "1 ...\n\n2 ..."
    const sectionRegex = /(?:^|\n\n)(\d+)\s+([^\n]+)\n([\s\S]*?)(?=(?:\n\n\d+\s+)|$)/g;
    const matches = Array.from(content.matchAll(sectionRegex));

    if (matches.length > 0) {
      return (
        <div className="space-y-4">
          {matches.map((match, idx) => {
            const num = match[1];
            const heading = match[2];
            const body = match[3];

            return (
              <div key={idx} className="flex items-start gap-3">
                {/* Number Badge */}
                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-[#0866F5] text-white font-bold text-xs shrink-0 mt-0.5 shadow-2xs">
                  {num}
                </div>

                <div className="flex-1 min-w-0">
                  <h4 className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white leading-snug">
                    {heading}
                  </h4>
                  <div className="mt-1 text-xs sm:text-[13px] text-[#2C3E5D] dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {body.trim()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="whitespace-pre-line text-xs sm:text-[13px] text-[#2C3E5D] dark:text-slate-200 leading-relaxed font-normal">
        {content}
      </div>
    );
  };

  const getCategoryBadgeClass = (category?: string) => {
    if (!category) return "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300";
    const lower = category.toLowerCase();
    if (lower.includes("quy chế")) {
      return "bg-[#EBF3FE] text-[#0866F5] dark:bg-[#122A4E] dark:text-[#3B82F6]";
    }
    if (lower.includes("hướng dẫn")) {
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    }
    if (lower.includes("biểu mẫu")) {
      return "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
    }
    return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-7 space-y-6">
      {messages.map((message) => {
        const isAssistant = message.role === "assistant";

        if (isAssistant) {
          const isWelcome = message.id.includes("welcome");
          const isErrorMessage =
            message.content === SAFE_STATIC_ERROR_MESSAGE ||
            message.content.startsWith("Hệ thống tư vấn hiện chưa thể xử lý");
          const trace = !isErrorMessage && !isWelcome
            ? message.reasoning ||
              resolveReasoningTrace({
                source: message.source,
                citations: message.citations,
                handover: message.handover,
                answer: message.content,
              })
            : null;

          return (
            <div key={message.id} className="flex items-start gap-3.5 max-w-3xl group">
              {/* Bot Avatar */}
              <div className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] shrink-0 shadow-2xs mt-0.5">
                <Bot className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>

              {/* AI Content Area */}
              <div className="flex flex-col min-w-0 flex-1 space-y-2">
                {/* Header label & time */}
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white">
                    Trợ lý học vụ
                  </span>
                  <span className="text-[10px] font-semibold text-[#0866F5] dark:text-[#3B82F6] bg-[#EBF3FE] dark:bg-[#122A4E] px-1.5 py-0.5 rounded-md">
                    Ebot
                  </span>
                  {message.source === "faq" && (
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded-md">
                      Câu hỏi thường gặp
                    </span>
                  )}
                  <span className="text-[11px] text-[#94A3B8]">
                    {message.timestamp}
                  </span>
                </div>

                {/* Ebot Reasoning Accordion (Option B: Smart Expanded for multi-step, max-height controlled) */}
                {trace && <ChatReasoningAccordion reasoning={trace} />}

                {/* Structured Text Content */}
                <div className="p-4 sm:p-5 rounded-2xl rounded-tl-sm bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] shadow-2xs space-y-4">
                  {renderStructuredContent(message.content)}

                  {/* Nguồn tham khảo (3 tài liệu) */}
                  {message.citations && message.citations.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#07164F] dark:text-white">
                          Nguồn tham khảo ({message.citations.length} tài liệu)
                        </span>
                        {message.citations[0] && onSelectCitation && (
                          <button
                            type="button"
                            onClick={() => onSelectCitation(message.citations![0])}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline"
                          >
                            <span>Xem thêm nguồn</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Source Rows */}
                      <div className="space-y-2">
                        {message.citations.map((cite) => {
                          const isPdf = cite.fileType === "pdf";
                          const isDoc = cite.fileType === "docx";

                          return (
                            <div
                              key={cite.id}
                              onClick={() => onSelectCitation?.(cite)}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFD] dark:bg-[#12223C] border border-[#EBF2FA] dark:border-[#1E3250] hover:border-[#0866F5]/40 hover:bg-[#EBF3FE]/70 dark:hover:bg-[#172D4D] transition-all cursor-pointer group/cite"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {/* File icon badge */}
                                {isPdf ? (
                                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#EF4444] text-white font-bold text-[9px] uppercase shrink-0 shadow-2xs">
                                    PDF
                                  </div>
                                ) : isDoc ? (
                                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#0866F5] text-white font-bold text-[9px] uppercase shrink-0 shadow-2xs">
                                    DOCX
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0866F5] shrink-0">
                                    <FileText className="w-3.5 h-3.5" />
                                  </div>
                                )}

                                <div className="flex flex-col min-w-0">
                                  <span className="text-xs font-semibold text-[#07164F] dark:text-white truncate group-hover/cite:text-[#0866F5] transition-colors">
                                    {cite.title}
                                  </span>
                                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                                    {cite.chapterSection || cite.source}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 ml-3">
                                {cite.documentCategory && (
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${getCategoryBadgeClass(
                                      cite.documentCategory
                                    )}`}
                                  >
                                    {cite.documentCategory}
                                  </span>
                                )}
                                <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] group-hover/cite:text-[#0866F5] transition-colors" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Message Actions Row */}
                <div className="flex items-center gap-3 px-1 text-slate-400 dark:text-slate-500">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onFeedback?.(message.id, "like")}
                      className={`p-1 rounded-md transition-colors ${
                        message.feedback === "like"
                          ? "text-[#0866F5] bg-blue-50 dark:bg-blue-950/40"
                          : "hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                      title="Câu trả lời hữu ích"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onFeedback?.(message.id, "dislike")}
                      className={`p-1 rounded-md transition-colors ${
                        message.feedback === "dislike"
                          ? "text-rose-600 bg-rose-50 dark:bg-rose-950/40"
                          : "hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                      title="Câu trả lời chưa chính xác"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(message)}
                      className="p-1 rounded-md hover:text-[#07164F] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Sao chép nội dung"
                    >
                      {copiedId === message.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        }

        // Student Message (Left-aligned assistant thread layout)
        return (
          <div key={message.id} className="flex items-start gap-3.5 max-w-3xl group">
            {/* User Avatar */}
            <div className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#0866F5] text-white font-bold text-xs shrink-0 shadow-2xs mt-0.5">
              {userInitials}
            </div>

            {/* User Content Area */}
            <div className="flex flex-col min-w-0 flex-1 space-y-2">
              {/* Header label & time */}
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-bold text-[#07164F] dark:text-white">
                  {userName}
                </span>
                <span className="text-[11px] text-[#94A3B8]">
                  {message.timestamp}
                </span>
              </div>

              {/* Message Bubble with Copy Icon at bottom-right corner */}
              <div className="relative group/bubble p-3.5 sm:p-4 pr-11 rounded-2xl rounded-tl-sm bg-[#EBF3FE] dark:bg-[#122A4E] border border-[#D5E4FA] dark:border-[#1E3A66] text-[#07164F] dark:text-white text-xs sm:text-sm font-medium shadow-2xs leading-relaxed">
                <div className="whitespace-pre-line leading-relaxed">
                  {message.content}
                </div>

                {/* Copy button at the bottom-right of the chat bubble */}
                <button
                  type="button"
                  onClick={() => handleCopy(message)}
                  className="absolute bottom-2.5 right-2.5 p-1 rounded-md text-slate-400 hover:text-[#07164F] dark:hover:text-white hover:bg-white/80 dark:hover:bg-[#1E3A66] transition-colors"
                  title="Sao chép câu hỏi"
                >
                  {copiedId === message.id ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {/* AI Progressive Thinking Indicator */}
      {isGenerating && (
        <LiveThinkingIndicator
          currentQuestion={
            [...messages].reverse().find((m) => m.role === "user")?.content
          }
        />
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}
