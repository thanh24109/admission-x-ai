"use client";

import React, { useRef, useState, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ConversationSidebar } from "./ConversationSidebar";
import { AcademicChatHeader } from "./AcademicChatHeader";
import { AcademicChatMessageList } from "./AcademicChatMessageList";
import { AcademicChatComposer } from "./AcademicChatComposer";
import { AcademicCitationPanel } from "./AcademicCitationPanel";
import { AcademicConversation, ChatCitation, ChatMessage } from "@/types/chat";
import {
  initialAcademicConversations,
  academicReferenceCitations,
} from "@/data/chatMockData";
import { useMockAuth } from "@/lib/mockAuth";
import { RotateCw, X } from "lucide-react";
import {
  createSafeErrorAssistantMessage,
  parseChatResponse,
} from "@/lib/chatClient";

export function AcademicChatWorkspace() {
  const pathname = usePathname();
  const isAdminChat = pathname?.startsWith("/admin");
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get("q");
  const queryHandledRef = useRef(false);

  const [conversations, setConversations] = useState<AcademicConversation[]>(
    initialAcademicConversations
  );
  const [activeConversationId, setActiveConversationId] = useState<string>("conv-1");
  const [selectedCitation, setSelectedCitation] = useState<ChatCitation>(
    academicReferenceCitations[0]
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);

  // Responsive mobile/drawer toggles
  const [isMobileConversationsOpen, setIsMobileConversationsOpen] = useState(false);
  const [isMobileCitationsOpen, setIsMobileCitationsOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const conversationResetIdRef = useRef<number>(0);
  const { user } = useMockAuth();

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || conversations[0];

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    setIsMobileConversationsOpen(false);
    const conv = conversations.find((c) => c.id === id);
    if (conv?.selectedCitationId) {
      const cite = academicReferenceCitations.find((c) => c.id === conv.selectedCitationId);
      if (cite) setSelectedCitation(cite);
    }
  };

  const handleNewConversation = () => {
    conversationResetIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
    setFailedMessage(null);

    const newId = `conv-${Date.now()}`;
    const newConv: AcademicConversation = {
      id: newId,
      title: "Hội thoại mới",
      messageCount: 0,
      updatedAt: "Vừa xong",
      selectedCitationId: "cite-qc-2023",
      messages: [],
    };

    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newId);
    setSelectedCitation(academicReferenceCitations[0]);
    setIsMobileConversationsOpen(false);
  };

  const handleRenameConversation = (id: string, newTitle: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (activeConversationId === id && remaining.length > 0) {
        setActiveConversationId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleClearMessages = () => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: [], messageCount: 0, updatedAt: "Vừa xong" }
          : c
      )
    );
  };

  const handleSendMessage = async (text: string, isRetry: boolean = false) => {
    const trimmed = text.trim();
    if (!trimmed || isGenerating) return;

    const currentResetId = conversationResetIdRef.current;
    const targetConversationId = activeConversationId;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes()
    ).padStart(2, "0")}`;

    // Add user message to active conversation
    if (!isRetry) {
      const userMessage: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: timeStr,
      };

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id === targetConversationId) {
            const isFirst = conv.messages.length === 0;
            return {
              ...conv,
              title: isFirst ? trimmed.slice(0, 45) : conv.title,
              messageCount: conv.messageCount + 1,
              updatedAt: "Vừa xong",
              messages: [...conv.messages, userMessage],
            };
          }
          return conv;
        })
      );
    }

    setIsGenerating(true);
    setFailedMessage(null);

    const timeoutId = setTimeout(() => {
      controller.abort();
    }, 15000);

    try {
      const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
      const payload: { message: string; candidate_id?: string } = {
        message: trimmed,
      };
      if (user?.id) {
        payload.candidate_id = user.id;
      }

      const response = await fetch(`${api}/api/v1/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (conversationResetIdRef.current !== currentResetId) return;

      if (response.ok) {
        const rawJson = await response.json();
        const parsed = parseChatResponse(rawJson);

        const assistantMessage: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: "assistant",
          content: parsed.answer,
          timestamp: timeStr,
          citations: parsed.citations.length > 0 ? parsed.citations : undefined,
          feedback: null,
        };

        if (parsed.citations.length > 0) {
          setSelectedCitation(parsed.citations[0]);
        }

        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === targetConversationId
              ? {
                  ...conv,
                  messageCount: conv.messageCount + 1,
                  updatedAt: "Vừa xong",
                  messages: [...conv.messages, assistantMessage],
                }
              : conv
          )
        );
        setFailedMessage(null);
        return;
      }

      // Backend error response
      const errorMsg = createSafeErrorAssistantMessage();
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === targetConversationId
            ? {
                ...conv,
                messageCount: conv.messageCount + 1,
                messages: [...conv.messages, errorMsg],
              }
            : conv
        )
      );
      setFailedMessage(trimmed);
    } catch {
      clearTimeout(timeoutId);
      if (conversationResetIdRef.current !== currentResetId) return;

      // Safe static error message (guaranteed no fake facts)
      const errorMsg = createSafeErrorAssistantMessage();
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === targetConversationId
            ? {
                ...conv,
                messageCount: conv.messageCount + 1,
                messages: [...conv.messages, errorMsg],
              }
            : conv
        )
      );
      setFailedMessage(trimmed);
    } finally {
      if (conversationResetIdRef.current === currentResetId) {
        setIsGenerating(false);
      }
    }
  };

  useEffect(() => {
    if (initialQuery && !queryHandledRef.current) {
      queryHandledRef.current = true;
      handleSendMessage(initialQuery);
    }
  }, [initialQuery]);

  const handleSelectCitation = (citation: ChatCitation) => {
    setSelectedCitation(citation);
    setIsMobileCitationsOpen(true);
  };

  const handleSelectQuestion = (question: string) => {
    handleSendMessage(question);
    setIsMobileCitationsOpen(false);
  };

  const messagesToRender = activeConversation ? activeConversation.messages : [];
  const citationsCount =
    messagesToRender.find((m) => m.role === "assistant" && m.citations?.length)?.citations?.length ||
    academicReferenceCitations.length;

  return (
    <div className="flex w-full h-full min-h-0 overflow-hidden bg-white dark:bg-[#071328]">
      {/* ========================================================= */}
      {/* COLUMN 2: Conversation History Sidebar (290–310px)        */}
      {/* Hidden on tablet/mobile; available as drawer              */}
      {/* ========================================================= */}
      <aside className="hidden lg:flex w-[290px] xl:w-[310px] shrink-0 h-full">
        <ConversationSidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onRenameConversation={handleRenameConversation}
          onDeleteConversation={handleDeleteConversation}
          className="w-full"
        />
      </aside>

      {/* ========================================================= */}
      {/* COLUMN 3: Central Chat Workspace (Largest Width)          */}
      {/* ========================================================= */}
      <main className="flex-1 flex flex-col min-w-0 h-full bg-[#F5F8FD] dark:bg-[#071328]">
        {/* Header */}
        <AcademicChatHeader
          title={activeConversation?.title || "Hội thoại học vụ"}
          onRenameTitle={(newTitle) =>
            activeConversation && handleRenameConversation(activeConversation.id, newTitle)
          }
          onToggleMobileConversations={() => setIsMobileConversationsOpen(true)}
          onToggleMobileCitations={() => setIsMobileCitationsOpen(true)}
          onClearMessages={handleClearMessages}
        />

        {/* Thanh chuyển nhanh qua Kho tri thức RAG trong trang quản trị */}
        {isAdminChat && (
          <div className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-blue-50/95 via-indigo-50/90 to-blue-50/95 dark:from-[#0E1E38] dark:via-[#13284A] dark:to-[#0E1E38] border-b border-blue-200/70 dark:border-blue-900/60 text-xs text-[#07164F] dark:text-blue-100 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#0866F5] dark:text-[#3B82F6] shrink-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Kiểm thử Chatbot AI học vụ:
              </span>
              <span className="text-slate-600 dark:text-slate-300 truncate hidden sm:inline">
                Thử nghiệm hỏi đáp quy chế và trích dẫn văn bản học vụ EPU.
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 ml-3">
              <Link
                href="/admin/documents"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline bg-white/80 dark:bg-slate-800 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 shadow-2xs hover:bg-white transition-all"
              >
                <span>Kho tri thức RAG</span>
                <span>→</span>
              </Link>
            </div>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#F5F8FD] dark:bg-[#071328]">
          <AcademicChatMessageList
            messages={messagesToRender}
            isGenerating={isGenerating}
            onSelectCitation={handleSelectCitation}
            onFeedback={(msgId, type) => {
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === activeConversationId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === msgId ? { ...m, feedback: m.feedback === type ? null : type } : m
                        ),
                      }
                    : c
                )
              );
            }}
          />

          {/* Retry notification banner on failure */}
          {failedMessage && !isGenerating && (
            <div className="flex items-center justify-between px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 animate-in fade-in duration-200">
              <span className="truncate pr-2">
                Hệ thống chưa nhận được phản hồi. Bạn có muốn thử lại câu hỏi vừa rồi không?
              </span>
              <button
                type="button"
                onClick={() => handleSendMessage(failedMessage, true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0866F5] hover:bg-[#0756B5] text-white font-semibold shrink-0 shadow-2xs transition-colors cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>Thử lại</span>
              </button>
            </div>
          )}

          {/* Composer */}
          <AcademicChatComposer
            onSendMessage={(msg) => handleSendMessage(msg, false)}
            isLoading={isGenerating}
          />
        </div>
      </main>

      {/* ========================================================= */}
      {/* COLUMN 4: Right Citation & Document Preview Panel         */}
      {/* Visible on Desktop (>= 1280px / 1440px)                   */}
      {/* ========================================================= */}
      <aside className="hidden xl:flex w-[360px] 2xl:w-[390px] shrink-0 h-full">
        <AcademicCitationPanel
          selectedCitation={selectedCitation}
          citationsCount={citationsCount}
          onSelectQuestion={handleSelectQuestion}
          className="w-full"
        />
      </aside>

      {/* ========================================================= */}
      {/* Mobile Drawer: Conversation History                       */}
      {/* ========================================================= */}
      {isMobileConversationsOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setIsMobileConversationsOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            aria-hidden="true"
          />
          <div className="relative w-full max-w-xs bg-white dark:bg-[#0A1730] h-full shadow-2xl z-10 flex flex-col">
            <div className="flex items-center justify-between p-3.5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
              <span className="text-sm font-bold text-[#07164F] dark:text-white">
                Lịch sử hội thoại
              </span>
              <button
                type="button"
                onClick={() => setIsMobileConversationsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">
              <ConversationSidebar
                conversations={conversations}
                activeConversationId={activeConversationId}
                onSelectConversation={handleSelectConversation}
                onNewConversation={handleNewConversation}
                onRenameConversation={handleRenameConversation}
                onDeleteConversation={handleDeleteConversation}
              />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Mobile / Tablet Drawer: Citation & Document Preview       */}
      {/* ========================================================= */}
      {isMobileCitationsOpen && (
        <div className="fixed inset-0 z-50 xl:hidden flex justify-end">
          <div
            onClick={() => setIsMobileCitationsOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            aria-hidden="true"
          />
          <div className="relative w-full max-w-md bg-white dark:bg-[#0A1730] h-full shadow-2xl z-10 flex flex-col">
            <AcademicCitationPanel
              selectedCitation={selectedCitation}
              citationsCount={citationsCount}
              onSelectQuestion={handleSelectQuestion}
              onCloseMobile={() => setIsMobileCitationsOpen(false)}
              className="w-full flex-1"
            />
          </div>
        </div>
      )}
    </div>
  );
}
