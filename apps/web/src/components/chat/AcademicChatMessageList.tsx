"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Info,
  LifeBuoy,
  Sparkles,
  Square,
  ThumbsDown,
  ThumbsUp,
  Volume2,
} from "lucide-react";
import { ChatCitation, ChatDocumentCard, ChatMessage } from "@/types/chat";
import {
  DOC_TYPE_LABELS,
  VALIDITY_LABELS,
  citationPill,
  formatIsoDate,
  splitLinks,
} from "@/lib/chatAnswer";
import { ChatReasoningAccordion } from "./ChatReasoningAccordion";
import { LiveThinkingIndicator } from "./LiveThinkingIndicator";
import { resolveReasoningTrace } from "@/lib/chatReasoning";
import { SAFE_STATIC_ERROR_MESSAGE } from "@/lib/chatClient";
import { useSpeechOutput } from "./useSpeechOutput";
import { TicketDraftCard } from "./TicketDraftCard";

interface AcademicChatMessageListProps {
  messages: ChatMessage[];
  isGenerating?: boolean;
  onSelectCitation?: (citation: ChatCitation) => void;
  onFeedback?: (messageId: string, type: "like" | "dislike") => void;
  /** Opens the original file of a document (signed link from the API). */
  onOpenDocument?: (documentId: string, page?: number) => void;
  /** Asks the question of an answer again for the chosen cohort. */
  onChooseCohort?: (question: string, cohort: number) => void;
  /** Link to a prefilled support request for an unanswered question (students only). */
  supportHrefFor?: (question?: string) => string | undefined;
  /** Conversation a support request sent from the chat refers to. */
  ticketConversationId?: string | null;
  /** Published FAQ questions offered under out-of-scope and personal answers. */
  suggestions?: string[];
  onAsk?: (question: string) => void;
}

const VIEWABLE = new Set(["pdf", "jpg", "jpeg", "png"]);

/** One pill per document and section: quotes of the same article share it (its first number). */
function pillGroups(citations: ChatCitation[]): { cite: ChatCitation; numbers: number[] }[] {
  const groups = new Map<string, { cite: ChatCitation; numbers: number[] }>();
  citations.forEach((cite, idx) => {
    const key = cite.documentId ? `${cite.documentId}|${cite.sectionLabel ?? ""}` : cite.id;
    const number = cite.number ?? idx + 1;
    const group = groups.get(key);
    if (group) group.numbers.push(number);
    else groups.set(key, { cite, numbers: [number] });
  });
  return [...groups.values()];
}

function DocumentCards({
  documents,
  heading,
  onOpen,
}: {
  documents: ChatDocumentCard[];
  heading: string;
  onOpen?: (documentId: string) => void;
}) {
  return (
    <div className="mt-4 space-y-2" aria-label={heading}>
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{heading}</p>
      {documents.map((doc, idx) => {
        const viewable = VIEWABLE.has(doc.fileType ?? "");
        const meta = [
          doc.docType ? DOC_TYPE_LABELS[doc.docType] : undefined,
          doc.issuingNumber,
          doc.validity ? VALIDITY_LABELS[doc.validity] : undefined,
          doc.postedOn ? `đăng ${formatIsoDate(doc.postedOn)}` : doc.issuedOn ? `ban hành ${formatIsoDate(doc.issuedOn)}` : undefined,
        ].filter(Boolean);
        return (
          <div
            key={doc.documentId}
            className={`flex items-start gap-3 rounded-xl border border-[#E3ECF8] p-3 dark:border-[#1E3250] ${
              idx === 0 ? "bg-[#F8FAFD] dark:bg-[#12223C]" : "bg-white dark:bg-transparent"
            }`}
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EBF3FE] text-[10px] font-bold uppercase text-[#0866F5] dark:bg-[#122A4E] dark:text-[#3B82F6]">
              {doc.fileType ?? <FileText className="h-4 w-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-[#07164F] dark:text-white">{doc.title}</p>
              {meta.length > 0 && <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">{meta.join(" · ")}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                {onOpen && (
                  <button
                    type="button"
                    onClick={() => onOpen(doc.documentId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0866F5] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#0756B5]"
                  >
                    {viewable ? <ExternalLink className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                    {viewable ? "Mở file" : "Tải file"}
                  </button>
                )}
                {doc.postUrl && (
                  <a
                    href={doc.postUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3ECF8] px-2.5 py-1 text-xs font-semibold text-[#0866F5] transition-colors hover:bg-[#EBF3FE] dark:border-[#1E3250] dark:text-[#3B82F6]"
                  >
                    Bài đăng gốc
                  </a>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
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
  onOpenDocument,
  onChooseCohort,
  supportHrefFor,
  ticketConversationId,
  suggestions = [],
  onAsk,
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
      return (
        <React.Fragment key={idx}>
          {splitLinks(part).map((piece, i) =>
            piece.href ? (
              <a
                key={i}
                href={piece.href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="break-all font-medium text-[#0866F5] underline-offset-2 hover:underline dark:text-[#3B82F6]"
              >
                {piece.text}
              </a>
            ) : (
              <React.Fragment key={i}>{piece.text}</React.Fragment>
            )
          )}
        </React.Fragment>
      );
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
        {messages.map((message, messageIndex) => {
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
          // The greeting is a fixed answer saved as "faq", but it is not a FAQ.
          const isFaq = message.source === "faq" && message.status !== "greeting";
          const isLast = message.id === lastAssistantId;
          const previous = messages[messageIndex - 1];
          const question = previous?.role === "user" ? previous.content : undefined;
          const notices = message.notices ?? [];
          const cohortApplied = notices.find((n) => n.kind === "cohort");
          const cohortChoice = notices.find((n) => n.kind === "cohort_unknown");
          const toVerify = notices.filter((n) => n.kind === "to_verify");
          const documents = message.documents ?? [];
          // Students only, like the plain link, which stays for answers without a draft.
          const ticketDraft = supportHrefFor ? message.ticketDraft : undefined;
          const supportHref =
            !ticketDraft &&
            (message.status === "not_found" || (message.handover && !message.status))
              ? supportHrefFor?.(question)
              : undefined;
          const offerSuggestions =
            (message.status === "out_of_scope" || message.status === "personal") && onAsk
              ? suggestions.slice(0, 3)
              : [];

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

                {cohortApplied && (
                  <p className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#EBF3FE] px-2.5 py-1 text-xs font-semibold text-[#0866F5] dark:bg-[#122A4E] dark:text-[#3B82F6]">
                    <GraduationCap className="h-3.5 w-3.5" aria-hidden />
                    {cohortApplied.text}
                  </p>
                )}

                {isError ? (
                  <p className="text-[15px] leading-7 text-rose-600 dark:text-rose-400">{message.content}</p>
                ) : (
                  renderAnswer(message.content, citations)
                )}

                {cohortChoice && (
                  <div className="mt-4 rounded-xl border border-[#D5E4F8] bg-[#F3F8FF] p-3 text-[13px] leading-6 text-[#07164F] dark:border-[#1E365E] dark:bg-[#122A4E] dark:text-slate-100">
                    <p className="flex gap-2">
                      <Info className="mt-1 h-4 w-4 shrink-0 text-[#0866F5]" aria-hidden />
                      <span>{cohortChoice.text}</span>
                    </p>
                    {question && onChooseCohort && cohortChoice.options.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 pl-6">
                        {cohortChoice.options.map((option) => (
                          <button
                            key={option.cohort}
                            type="button"
                            disabled={isGenerating}
                            onClick={() => onChooseCohort(question, option.cohort)}
                            className="rounded-full border border-[#0866F5]/30 bg-white px-3 py-1 text-xs font-semibold text-[#0866F5] transition-colors enabled:hover:bg-[#0866F5] enabled:hover:text-white disabled:opacity-50 dark:bg-transparent dark:text-[#3B82F6]"
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {toVerify.map((notice, idx) => (
                  <div
                    key={idx}
                    className="mt-3 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                    <span>{notice.text}</span>
                  </div>
                ))}

                {documents.length > 0 && (
                  <DocumentCards
                    documents={documents}
                    heading={message.status === "document_request" ? "Tài liệu phù hợp" : "Tài liệu gần nhất"}
                    onOpen={onOpenDocument}
                  />
                )}

                {ticketDraft && (
                  <TicketDraftCard draft={ticketDraft} conversationId={ticketConversationId} />
                )}

                {supportHref && (
                  <Link
                    href={supportHref}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0866F5] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0756B5]"
                  >
                    Gửi câu hỏi cho cán bộ học vụ
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  </Link>
                )}

                {offerSuggestions.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bạn có thể hỏi</p>
                    <div className="flex flex-wrap gap-2">
                      {offerSuggestions.map((item) => (
                        <button
                          key={item}
                          type="button"
                          disabled={isGenerating}
                          onClick={() => onAsk?.(item)}
                          className="max-w-full truncate rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 transition-colors enabled:hover:border-[#0866F5]/40 enabled:hover:bg-[#F3F8FF] disabled:opacity-50 dark:border-slate-700 dark:bg-transparent dark:text-slate-200"
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(citations.length > 0 || isFaq) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {isFaq && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
                        Câu hỏi thường gặp
                      </span>
                    )}
                    {pillGroups(citations).map(({ cite, numbers }) => {
                      const pill = citationPill(cite);
                      const where = pill.where ?? (cite.shortName ? undefined : cite.source);
                      return (
                      <button
                        key={cite.id}
                        type="button"
                        onClick={() => onSelectCitation?.(cite)}
                        title={[cite.title, cite.sectionLabel || cite.chapterSection || cite.source].filter(Boolean).join(" · ")}
                        className="group/cite inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-3 text-xs text-slate-600 transition-colors hover:border-[#0866F5]/40 hover:bg-[#F3F8FF] dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-semibold text-slate-500 group-hover/cite:bg-[#0866F5] group-hover/cite:text-white dark:bg-slate-800">
                          {citations.length > 1 ? numbers[0] : <FileText className="h-3 w-3" />}
                        </span>
                        <span className="max-w-[14rem] truncate font-medium text-slate-700 dark:text-slate-200">
                          {pill.name}
                        </span>
                        {where && (
                          <span className="hidden max-w-[10rem] truncate text-slate-400 sm:inline">{where}</span>
                        )}
                      </button>
                      );
                    })}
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
                    {!isError && supportHrefFor && !ticketDraft && !supportHref && (
                      <Link
                        href={supportHrefFor(question) ?? "/candidate/support/new"}
                        className={actionButton}
                        title="Hỏi cán bộ"
                        aria-label="Gửi câu hỏi này cho cán bộ"
                      >
                        <LifeBuoy className="h-4 w-4" />
                      </Link>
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
