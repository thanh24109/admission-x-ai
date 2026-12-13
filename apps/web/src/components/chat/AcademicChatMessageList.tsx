"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, FileText, Sparkles, Square, ThumbsDown, ThumbsUp, Volume2 } from "lucide-react";
import { ChatCitation, ChatMessage } from "@/types/chat";
import { ChatReasoningAccordion } from "./ChatReasoningAccordion";
import { LiveThinkingIndicator } from "./LiveThinkingIndicator";
import { resolveReasoningTrace } from "@/lib/chatReasoning";
import { SAFE_STATIC_ERROR_MESSAGE } from "@/lib/chatClient";
import { useSpeechOutput } from "./useSpeechOutput";

interface AcademicChatMessageListProps {
  messages: ChatMessage[];
  isGenerating?: boolean;
  onSelectCitation?: (citation: ChatCitation) => void;
  onFeedback?: (messageId: string, type: "like" | "dislike") => void;
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "ul"; items: { text: string; level: number }[] }
  | { kind: "ol"; start: number; items: string[] };

/** Plain answer text → paragraphs and lists ("- ", "• ", "+ " nested, "1. "). */
function toBlocks(content: string): Block[] {
  const blocks: Block[] = [];
  const last = () => blocks[blocks.length - 1];
  for (const raw of content.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      blocks.push({ kind: "p", lines: [] });
      continue;
    }
    const bullet = line.match(/^\s*([-•*+])\s+(.*)$/);
    const ordered = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (bullet) {
      const level = bullet[1] === "+" || /^\s{2,}/.test(line) ? 2 : 1;
      const prev = last();
      if (prev?.kind === "ul") prev.items.push({ text: bullet[2], level });
      else blocks.push({ kind: "ul", items: [{ text: bullet[2], level }] });
    } else if (ordered) {
      const prev = last();
      if (prev?.kind === "ol") prev.items.push(ordered[2]);
      else blocks.push({ kind: "ol", start: Number(ordered[1]), items: [ordered[2]] });
    } else {
      const prev = last();
      if (prev?.kind === "p" && prev.lines.length > 0) prev.lines.push(line);
      else blocks.push({ kind: "p", lines: [line] });
    }
  }
  return blocks.filter((b) => b.kind !== "p" || b.lines.length > 0);
}

export function AcademicChatMessageList({
  messages,
  isGenerating = false,
  onSelectCitation,
  onFeedback,
}: AcademicChatMessageListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const speech = useSpeechOutput();
  const { stop: stopSpeech } = speech;

  // A new question stops the answer being read.
  useEffect(() => {
    if (isGenerating) stopSpeech();
  }, [isGenerating, stopSpeech]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

  const handleCopy = (message: ChatMessage) => {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(message.content);
    setCopiedId(message.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  /** **bold** and [n] citation markers inside a line. */
  const renderInline = (text: string, citations?: ChatCitation[]) =>
    text.split(/(\*\*[^*]+\*\*|\[\d+\])/g).map((part, idx) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        return (
          <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      const marker = part.match(/^\[(\d+)\]$/);
      if (marker) {
        const cite = citations?.[Number(marker[1]) - 1];
        return (
          <button
            key={idx}
            type="button"
            disabled={!cite}
            onClick={() => cite && onSelectCitation?.(cite)}
            title={cite?.title}
            className="mx-0.5 inline-flex h-[18px] min-w-[18px] -translate-y-px items-center justify-center rounded-full bg-slate-100 px-1 align-middle text-[10.5px] font-semibold text-slate-600 transition-colors enabled:hover:bg-[#0866F5] enabled:hover:text-white dark:bg-slate-800 dark:text-slate-300"
          >
            {marker[1]}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });

  const renderAnswer = (content: string, citations?: ChatCitation[]) => (
    <div className="space-y-3 text-[15px] leading-7 text-slate-800 dark:text-slate-100">
      {toBlocks(content).map((block, idx) => {
        if (block.kind === "p") {
          return (
            <p key={idx}>
              {block.lines.map((line, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <br />}
                  {renderInline(line, citations)}
                </React.Fragment>
              ))}
            </p>
          );
        }
        if (block.kind === "ol") {
          return (
            <ol key={idx} start={block.start} className="list-decimal space-y-1.5 pl-6 marker:text-slate-400">
              {block.items.map((item, i) => (
                <li key={i} className="pl-1">
                  {renderInline(item, citations)}
                </li>
              ))}
            </ol>
          );
        }
        return (
          <ul key={idx} className="space-y-1.5">
            {block.items.map((item, i) => (
              <li
                key={i}
                className={`relative ${item.level === 2 ? "pl-11" : "pl-5"} before:absolute before:top-[0.7em] before:rounded-full ${
                  item.level === 2
                    ? "before:left-6 before:h-1.5 before:w-1.5 before:border before:border-slate-400"
                    : "before:left-1 before:h-1.5 before:w-1.5 before:bg-slate-400"
                }`}
              >
                {renderInline(item.text, citations)}
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );

  const actionButton =
    "flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200";

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6">
        {messages.map((message) => {
          if (message.role !== "assistant") {
            return (
              <div key={message.id} className="group flex flex-col items-end gap-1">
                <div className="max-w-[85%] whitespace-pre-line rounded-3xl bg-[#EEF2F7] px-4 py-2.5 text-[15px] leading-7 text-slate-900 dark:bg-[#1A2A44] dark:text-slate-50">
                  {message.content}
                </div>
                <div className="flex items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <span className="px-1 text-xs text-slate-400">{message.timestamp}</span>
                  <button type="button" onClick={() => handleCopy(message)} className={actionButton} title="Sao chép câu hỏi" aria-label="Sao chép câu hỏi">
                    {copiedId === message.id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            );
          }

          const isWelcome = message.id.includes("welcome");
          const isError =
            message.content === SAFE_STATIC_ERROR_MESSAGE ||
            message.content.startsWith("Hệ thống tư vấn hiện chưa thể xử lý");
          const trace =
            !isError && !isWelcome
              ? message.reasoning ||
                resolveReasoningTrace({
                  source: message.source,
                  citations: message.citations,
                  handover: message.handover,
                  answer: message.content,
                })
              : null;
          const citations = message.citations ?? [];
          const isLast = message.id === lastAssistantId;

          return (
            <div key={message.id} className="group flex items-start gap-3 sm:gap-4">
              <div className="mt-0.5 hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0866F5] to-[#07164F] text-white sm:flex">
                <Sparkles className="h-3.5 w-3.5" />
              </div>

              <div className="min-w-0 flex-1">
                {trace && (
                  <ChatReasoningAccordion
                    reasoning={trace}
                    citations={citations}
                    handover={message.handover}
                    showTime={Boolean(message.reasoning)}
                  />
                )}

                {isError ? (
                  <p className="text-[15px] leading-7 text-rose-600 dark:text-rose-400">{message.content}</p>
                ) : (
                  renderAnswer(message.content, citations)
                )}

                {(citations.length > 0 || message.source === "faq") && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {message.source === "faq" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
                        Câu hỏi thường gặp
                      </span>
                    )}
                    {citations.map((cite, idx) => (
                      <button
                        key={cite.id}
                        type="button"
                        onClick={() => onSelectCitation?.(cite)}
                        title={[cite.title, cite.chapterSection || cite.source].filter(Boolean).join(" · ")}
                        className="group/cite inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-xs text-slate-600 transition-colors hover:border-[#0866F5]/40 hover:bg-[#F3F8FF] dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-500 group-hover/cite:bg-[#0866F5] group-hover/cite:text-white dark:bg-slate-800">
                          {citations.length > 1 ? idx + 1 : <FileText className="h-3 w-3" />}
                        </span>
                        <span className="max-w-[14rem] truncate font-medium text-slate-700 dark:text-slate-200">
                          {cite.title}
                        </span>
                        {(cite.chapterSection || cite.source) && (
                          <span className="hidden max-w-[10rem] truncate text-slate-400 sm:inline">
                            {cite.chapterSection || cite.source}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {!isWelcome && (
                  <div
                    className={`-ml-1.5 mt-2 flex items-center gap-0.5 transition-opacity ${
                      isLast ? "" : "sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100"
                    }`}
                  >
                    <button type="button" onClick={() => handleCopy(message)} className={actionButton} title="Sao chép" aria-label="Sao chép câu trả lời">
                      {copiedId === message.id ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    </button>
                    {!isError && speech.supported && (
                      <button
                        type="button"
                        onClick={() => speech.toggle(message.id, message.content)}
                        aria-pressed={speech.speakingId === message.id}
                        className={`${actionButton} ${speech.speakingId === message.id ? "!text-[#0866F5]" : ""}`}
                        title={speech.speakingId === message.id ? "Dừng đọc" : "Đọc câu trả lời"}
                        aria-label={speech.speakingId === message.id ? "Dừng đọc câu trả lời" : "Đọc câu trả lời"}
                      >
                        {speech.speakingId === message.id ? (
                          <span className="relative flex h-4 w-4 items-center justify-center">
                            <span className="absolute inset-0 rounded-full bg-[#0866F5]/25 motion-safe:animate-ping" aria-hidden />
                            <Square className="relative h-3 w-3 fill-current" />
                          </span>
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    {!isError && (
                      <>
                        <button
                          type="button"
                          onClick={() => onFeedback?.(message.id, "like")}
                          aria-pressed={message.feedback === "like"}
                          className={`${actionButton} ${message.feedback === "like" ? "!text-[#0866F5]" : ""}`}
                          title="Câu trả lời hữu ích"
                          aria-label="Câu trả lời hữu ích"
                        >
                          <ThumbsUp className={`h-4 w-4 ${message.feedback === "like" ? "fill-current" : ""}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onFeedback?.(message.id, "dislike")}
                          aria-pressed={message.feedback === "dislike"}
                          className={`${actionButton} ${message.feedback === "dislike" ? "!text-rose-600" : ""}`}
                          title="Câu trả lời chưa chính xác"
                          aria-label="Câu trả lời chưa chính xác"
                        >
                          <ThumbsDown className={`h-4 w-4 ${message.feedback === "dislike" ? "fill-current" : ""}`} />
                        </button>
                      </>
                    )}
                    <span className="ml-1.5 text-xs text-slate-400">{message.timestamp}</span>
                    {speech.error?.id === message.id && (
                      <span role="status" className="ml-2 text-xs text-rose-600 dark:text-rose-400">
                        {speech.error.message}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isGenerating && (
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0866F5] to-[#07164F] text-white sm:flex">
              <Sparkles className="h-3.5 w-3.5" />
            </div>
            <LiveThinkingIndicator
              currentQuestion={[...messages].reverse().find((m) => m.role === "user")?.content}
            />
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
