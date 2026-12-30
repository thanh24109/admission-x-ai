"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ConversationSidebar } from "./ConversationSidebar";
import { AcademicChatHeader } from "./AcademicChatHeader";
import { AcademicChatMessageList } from "./AcademicChatMessageList";
import { AcademicChatComposer } from "./AcademicChatComposer";
import { AcademicCitationPanel } from "./AcademicCitationPanel";
import { ChatPanelResizeHandle } from "./ChatPanelResizeHandle";
import { ChatFlowGraph, type TracedTurn } from "./ChatFlowGraph";
import {
  DocumentPreviewDialog,
  type DocumentPreviewTarget,
} from "@/components/documents/DocumentPreviewDialog";
import { AcademicConversation, ChatCitation, ChatMessage } from "@/types/chat";
import { useAuth } from "@/lib/authContext";
import { ApiError } from "@/lib/apiClient";
import { createSafeErrorAssistantMessage } from "@/lib/chatClient";
import { DEFAULT_CONVERSATION_TITLE, isSavedMessage } from "@/lib/chatConversations";
import { questionForCohort, supportRequestHref } from "@/lib/chatAnswer";
import {
  DEFAULT_LEFT_WIDTH,
  MIN_LEFT_WIDTH,
  MAX_LEFT_WIDTH,
  DEFAULT_RIGHT_WIDTH,
  MIN_RIGHT_WIDTH,
  MAX_RIGHT_WIDTH,
  MIN_CENTER_WIDTH,
  STORAGE_KEY_LEFT_WIDTH,
  STORAGE_KEY_RIGHT_WIDTH,
  calculateLeftDragWidth,
  calculateRightDragWidth,
  adjustLeftWidthByKey,
  adjustRightWidthByKey,
  parseStoredWidth,
  saveStoredWidth,
} from "@/lib/chatPanelResize";
import { createChatService } from "@/services/chatService";
import { cn } from "@/lib/utils";
import { Bot, Loader2, RotateCw, X } from "lucide-react";

/** Retrieval + the answer model can take a while; give up after this long. */
const SEND_TIMEOUT_MS = 45_000;

const clock = (now: Date) =>
  `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback);

export function AcademicChatWorkspace() {
  const pathname = usePathname();
  const isAdminChat = pathname?.startsWith("/admin");
  // Support requests are the students' (/candidate/support); staff and admin chats do not offer them.
  const isStudentChat = Boolean(pathname?.startsWith("/candidate"));
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get("q");
  const initialConversation = searchParams?.get("conversation");
  const queryHandledRef = useRef(false);

  const { authFetch } = useAuth();
  const service = useMemo(() => createChatService(authFetch), [authFetch]);

  // Saved conversations of the signed-in user; `activeConversationId` null is a new, unsaved one.
  const [conversations, setConversations] = useState<AcademicConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(initialConversation ?? null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  // Hidden until the user clicks a source of an answer.
  const [selectedCitation, setSelectedCitation] = useState<ChatCitation | null>(null);
  const [preview, setPreview] = useState<DocumentPreviewTarget | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);

  // Responsive mobile/drawer toggles
  const [isMobileConversationsOpen, setIsMobileConversationsOpen] = useState(false);
  const [isMobileCitationsOpen, setIsMobileCitationsOpen] = useState(false);

  // Resizable 3-pane layout state
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [leftWidth, setLeftWidth] = useState<number>(DEFAULT_LEFT_WIDTH);
  const [rightWidth, setRightWidth] = useState<number>(DEFAULT_RIGHT_WIDTH);
  const [activeDrag, setActiveDrag] = useState<"left" | "right" | null>(null);

  // Refs for tracking during active drag (avoid stale closure in window event listeners)
  const activeDragRef = useRef<"left" | "right" | null>(null);
  const startCoordRef = useRef<number>(0);
  const startWidthRef = useRef<number>(0);
  const leftWidthRef = useRef<number>(leftWidth);
  const rightWidthRef = useRef<number>(rightWidth);

  useEffect(() => {
    leftWidthRef.current = leftWidth;
  }, [leftWidth]);

  useEffect(() => {
    rightWidthRef.current = rightWidth;
  }, [rightWidth]);

  // Load persisted widths from localStorage on mount
  useEffect(() => {
    try {
      const savedLeft = localStorage.getItem(STORAGE_KEY_LEFT_WIDTH);
      const parsedLeft = parseStoredWidth(savedLeft, DEFAULT_LEFT_WIDTH, MIN_LEFT_WIDTH, MAX_LEFT_WIDTH);
      if (parsedLeft !== DEFAULT_LEFT_WIDTH) {
        setLeftWidth(parsedLeft);
      }

      const savedRight = localStorage.getItem(STORAGE_KEY_RIGHT_WIDTH);
      const parsedRight = parseStoredWidth(savedRight, DEFAULT_RIGHT_WIDTH, MIN_RIGHT_WIDTH, MAX_RIGHT_WIDTH);
      if (parsedRight !== DEFAULT_RIGHT_WIDTH) {
        setRightWidth(parsedRight);
      }
    } catch {
      // Storage access blocked or unavailable in sandbox
    }
  }, []);

  // Handle pointer down on splitter handles
  const handleStartDrag = useCallback(
    (side: "left" | "right", e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return; // Only primary mouse button
      e.preventDefault();
      activeDragRef.current = side;
      setActiveDrag(side);
      startCoordRef.current = e.clientX;
      startWidthRef.current = side === "left" ? leftWidthRef.current : rightWidthRef.current;

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      const handlePointerMove = (moveEvent: PointerEvent) => {
        if (!activeDragRef.current) return;
        const delta = moveEvent.clientX - startCoordRef.current;
        const containerWidth = containerRef.current?.clientWidth;
        const isXl = typeof window !== "undefined" ? window.innerWidth >= 1280 : true;

        if (activeDragRef.current === "left") {
          const next = calculateLeftDragWidth(
            startWidthRef.current,
            delta,
            containerWidth,
            rightWidthRef.current,
            isXl
          );
          setLeftWidth(next);
        } else {
          const isLg = typeof window !== "undefined" ? window.innerWidth >= 1024 : true;
          const next = calculateRightDragWidth(
            startWidthRef.current,
            delta,
            containerWidth,
            leftWidthRef.current,
            isLg
          );
          setRightWidth(next);
        }
      };

      const handlePointerUp = () => {
        const finishedSide = activeDragRef.current;
        activeDragRef.current = null;
        setActiveDrag(null);

        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);

        document.body.style.removeProperty("cursor");
        document.body.style.removeProperty("user-select");

        // Persist final width
        if (finishedSide === "left") {
          saveStoredWidth(STORAGE_KEY_LEFT_WIDTH, leftWidthRef.current);
        } else if (finishedSide === "right") {
          saveStoredWidth(STORAGE_KEY_RIGHT_WIDTH, rightWidthRef.current);
        }
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);
    },
    []
  );

  // Keyboard navigation on handles
  const handleHandleKeyDown = useCallback(
    (side: "left" | "right", e: React.KeyboardEvent<HTMLDivElement>) => {
      if (side === "left") {
        const next = adjustLeftWidthByKey(leftWidth, e.key, e.shiftKey);
        if (next !== null) {
          e.preventDefault();
          const containerWidth = containerRef.current?.clientWidth;
          const isXl = typeof window !== "undefined" ? window.innerWidth >= 1280 : true;
          const clamped = calculateLeftDragWidth(
            next,
            0,
            containerWidth,
            rightWidth,
            isXl
          );
          setLeftWidth(clamped);
          saveStoredWidth(STORAGE_KEY_LEFT_WIDTH, clamped);
        }
      } else {
        const next = adjustRightWidthByKey(rightWidth, e.key, e.shiftKey);
        if (next !== null) {
          e.preventDefault();
          const containerWidth = containerRef.current?.clientWidth;
          const isLg = typeof window !== "undefined" ? window.innerWidth >= 1024 : true;
          const clamped = calculateRightDragWidth(
            next,
            0,
            containerWidth,
            leftWidth,
            isLg
          );
          setRightWidth(clamped);
          saveStoredWidth(STORAGE_KEY_RIGHT_WIDTH, clamped);
        }
      }
    },
    [leftWidth, rightWidth]
  );

  // Double click reset
  const handleResetLeft = useCallback(() => {
    setLeftWidth(DEFAULT_LEFT_WIDTH);
    saveStoredWidth(STORAGE_KEY_LEFT_WIDTH, DEFAULT_LEFT_WIDTH);
  }, []);

  const handleResetRight = useCallback(() => {
    setRightWidth(DEFAULT_RIGHT_WIDTH);
    saveStoredWidth(STORAGE_KEY_RIGHT_WIDTH, DEFAULT_RIGHT_WIDTH);
  }, []);

  // Window resize protection
  useEffect(() => {
    const handleWindowResize = () => {
      if (!containerRef.current) return;
      const containerWidth = containerRef.current.clientWidth;
      const isXl = window.innerWidth >= 1280;
      const isLg = window.innerWidth >= 1024;

      if (isXl) {
        const total = leftWidth + rightWidth;
        const maxTotal = containerWidth - MIN_CENTER_WIDTH;
        if (total > maxTotal && maxTotal > 0) {
          const ratio = maxTotal / total;
          setLeftWidth((w) => Math.max(MIN_LEFT_WIDTH, Math.floor(w * ratio)));
          setRightWidth((w) => Math.max(MIN_RIGHT_WIDTH, Math.floor(w * ratio)));
        }
      } else if (isLg) {
        const maxAllowed = containerWidth - MIN_CENTER_WIDTH;
        if (leftWidth > maxAllowed && maxAllowed >= MIN_LEFT_WIDTH) {
          setLeftWidth(maxAllowed);
        }
      }
    };

    window.addEventListener("resize", handleWindowResize);
    return () => window.removeEventListener("resize", handleWindowResize);
  }, [leftWidth, rightWidth]);

  const abortControllerRef = useRef<AbortController | null>(null);
  const conversationResetIdRef = useRef<number>(0);
  // Local error bubble of the last failure, removed when the question is sent again.
  const failedBubbleRef = useRef<string | null>(null);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;
  const messagesToRender = useMemo(() => activeConversation?.messages ?? [], [activeConversation]);

  const updateConversation = useCallback(
    (id: string, change: (conversation: AcademicConversation) => AcademicConversation) => {
      setConversations((prev) => prev.map((c) => (c.id === id ? change(c) : c)));
    },
    []
  );

  /** Load the messages of a conversation once. */
  const loadMessages = useCallback(
    async (id: string) => {
      setIsLoadingMessages(true);
      try {
        const detail = await service.getConversation(id);
        setConversations((prev) =>
          prev.some((c) => c.id === id) ? prev.map((c) => (c.id === id ? detail : c)) : [detail, ...prev]
        );
      } catch (error) {
        if (error instanceof ApiError && error.code === "conversation_not_found") {
          setActiveConversationId((current) => (current === id ? null : current));
          setNotice("Không tìm thấy cuộc trò chuyện này.");
        } else {
          setNotice(errorText(error, "Không tải được tin nhắn của cuộc trò chuyện."));
        }
      } finally {
        setIsLoadingMessages(false);
      }
    },
    [service]
  );

  useEffect(() => {
    let cancelled = false;
    service
      .listConversations()
      .then((page) => {
        if (cancelled) return;
        // Keep what was opened or started while the list was loading.
        setConversations((prev) => [
          ...prev,
          ...page.items.filter((item) => !prev.some((c) => c.id === item.id)),
        ]);
        setNextCursor(page.nextCursor);
      })
      .catch((error) => {
        if (!cancelled) setNotice(errorText(error, "Không tải được danh sách cuộc trò chuyện."));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingList(false);
      });
    service
      .suggestions()
      .then((questions) => {
        if (!cancelled) setSuggestions(questions);
      })
      .catch(() => undefined); // suggestions are optional
    return () => {
      cancelled = true;
    };
  }, [service]);

  // A link to one conversation (?conversation=<id> from the history page).
  useEffect(() => {
    if (initialConversation) loadMessages(initialConversation);
  }, [initialConversation, loadMessages]);

  const handleLoadMore = async () => {
    if (!nextCursor) return;
    setIsLoadingMore(true);
    try {
      const page = await service.listConversations(nextCursor);
      setConversations((prev) => [
        ...prev,
        ...page.items.filter((item) => !prev.some((c) => c.id === item.id)),
      ]);
      setNextCursor(page.nextCursor);
    } catch (error) {
      setNotice(errorText(error, "Không tải được thêm cuộc trò chuyện."));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    setIsMobileConversationsOpen(false);
    setSelectedCitation(null);
    setFailedMessage(null);
    setNotice(null);
    if (!conversations.find((c) => c.id === id)?.loaded) loadMessages(id);
  };

  const handleNewConversation = () => {
    conversationResetIdRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsGenerating(false);
    setFailedMessage(null);
    setNotice(null);
    setActiveConversationId(null);
    setSelectedCitation(null);
    setIsMobileConversationsOpen(false);
  };

  const handleRenameConversation = async (id: string, newTitle: string) => {
    const before = conversations.find((c) => c.id === id)?.title;
    updateConversation(id, (c) => ({ ...c, title: newTitle }));
    try {
      await service.renameConversation(id, newTitle);
    } catch (error) {
      if (before !== undefined) updateConversation(id, (c) => ({ ...c, title: before }));
      setNotice(errorText(error, "Không đổi được tên cuộc trò chuyện."));
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await service.deleteConversation(id);
    } catch (error) {
      setNotice(errorText(error, "Không xóa được cuộc trò chuyện."));
      return;
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setSelectedCitation(null);
      setFailedMessage(null);
    }
  };

  const handleClearMessages = async () => {
    if (!activeConversation) return;
    try {
      await service.clearMessages(activeConversation.id);
    } catch (error) {
      setNotice(errorText(error, "Không xóa được nội dung cuộc trò chuyện."));
      return;
    }
    updateConversation(activeConversation.id, (c) => ({ ...c, messages: [], messageCount: 0 }));
    setSelectedCitation(null);
    setFailedMessage(null);
  };

  const handleFeedback = async (messageId: string, type: "like" | "dislike") => {
    if (!activeConversation || !isSavedMessage(messageId)) return;
    const conversationId = activeConversation.id;
    const before = activeConversation.messages.find((m) => m.id === messageId)?.feedback ?? null;
    const next = before === type ? null : type;
    const setValue = (feedback: "like" | "dislike" | null) =>
      updateConversation(conversationId, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === messageId ? { ...m, feedback } : m)),
      }));
    setValue(next);
    try {
      await service.setFeedback(conversationId, messageId, next);
    } catch (error) {
      setValue(before);
      setNotice(errorText(error, "Không lưu được đánh giá."));
    }
  };

  const handleSendMessage = async (text: string, isRetry: boolean = false) => {
    const trimmed = text.trim();
    if (!trimmed || isGenerating) return;

    const resetId = conversationResetIdRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsGenerating(true);
    setFailedMessage(null);
    setNotice(null);

    // The first question of a new conversation creates it.
    let conversationId = activeConversationId;
    if (!conversationId) {
      try {
        const created = await service.createConversation();
        if (conversationResetIdRef.current !== resetId) return;
        conversationId = created.id;
        setConversations((prev) => [created, ...prev]);
        setActiveConversationId(created.id);
      } catch (error) {
        if (conversationResetIdRef.current === resetId) {
          setIsGenerating(false);
          setNotice(errorText(error, "Không tạo được cuộc trò chuyện. Vui lòng thử lại."));
        }
        return;
      }
    }
    const targetId = conversationId;

    const now = new Date();
    const tempUserId = `msg-u-${now.getTime()}`;
    updateConversation(targetId, (c) => {
      const messages = c.messages.filter((m) => m.id !== failedBubbleRef.current);
      if (isRetry) return { ...c, messages };
      const userMessage: ChatMessage = { id: tempUserId, role: "user", content: trimmed, timestamp: clock(now) };
      return { ...c, messages: [...messages, userMessage], updatedAt: "Vừa xong" };
    });
    failedBubbleRef.current = null;

    const timeoutId = setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
    try {
      const reply = await service.send(trimmed, {
        conversationId: targetId,
        retry: isRetry,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (conversationResetIdRef.current !== resetId) return;

      const assistantMessage: ChatMessage = {
        id: reply.messageId ?? `msg-a-${now.getTime()}`,
        role: "assistant",
        content: reply.answer,
        timestamp: clock(new Date()),
        citations: reply.citations.length > 0 ? reply.citations : undefined,
        feedback: null,
        source: reply.source ?? null,
        handover: reply.handover,
        reasoning: reply.reasoning,
        trace: reply.trace,
        status: reply.status,
        points: reply.points.length > 0 ? reply.points : undefined,
        documents: reply.documents.length > 0 ? reply.documents : undefined,
        notices: reply.notices.length > 0 ? reply.notices : undefined,
        ticketDraft: reply.ticketDraft,
      };
      setConversations((prev) => {
        const current = prev.find((c) => c.id === targetId);
        if (!current) return prev;
        const updated: AcademicConversation = {
          ...current,
          title: reply.conversationTitle ?? current.title,
          messageCount: current.messages.filter((m) => m.id !== tempUserId).length + 2,
          updatedAt: "Vừa xong",
          messages: [
            ...current.messages.map((m) =>
              m.id === tempUserId && reply.userMessageId ? { ...m, id: reply.userMessageId } : m
            ),
            assistantMessage,
          ],
        };
        // The conversation with the latest message goes first.
        return [updated, ...prev.filter((c) => c.id !== targetId)];
      });
    } catch {
      clearTimeout(timeoutId);
      if (conversationResetIdRef.current !== resetId) return;
      // Safe static error message (guaranteed no fake facts); not saved.
      const errorMsg = createSafeErrorAssistantMessage();
      failedBubbleRef.current = errorMsg.id;
      updateConversation(targetId, (c) => ({ ...c, messages: [...c.messages, errorMsg] }));
      setFailedMessage(trimmed);
    } finally {
      if (conversationResetIdRef.current === resetId) setIsGenerating(false);
    }
  };

  useEffect(() => {
    if (initialQuery && !queryHandledRef.current) {
      queryHandledRef.current = true;
      handleSendMessage(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the ?q= of the first render
  }, [initialQuery]);

  const handleSelectCitation = (citation: ChatCitation) => {
    setSelectedCitation(citation);
    setIsMobileCitationsOpen(true);
  };

  const handleSelectQuestion = (question: string) => {
    handleSendMessage(question);
    setIsMobileCitationsOpen(false);
  };

  // The original file opens in a dialog next to the quotes the answer took from it: the sources
  // of the answer the selected source belongs to, when they come from this document.
  const handleOpenDocument = (documentId: string, page?: number) => {
    const owner = selectedCitation
      ? messagesToRender.find((m) => m.citations?.includes(selectedCitation))
      : undefined;
    const fromDocument =
      selectedCitation?.documentId === documentId
        ? (owner?.citations ?? [selectedCitation]).filter((c) => c.documentId === documentId)
        : [];
    const first = fromDocument[0];
    setPreview({
      documentId,
      page,
      title: first?.title,
      fileType: first?.originalFileType ?? first?.fileType,
      evidence: fromDocument.map((c) => ({
        number: c.number,
        quote: c.quote,
        excerpt: c.excerpt,
        pages: c.pages,
        label: c.sectionLabel,
      })),
      selected: selectedCitation ? Math.max(fromDocument.indexOf(selectedCitation), 0) : 0,
    });
  };

  const handleChooseCohort = (question: string, cohort: number) => {
    handleSendMessage(questionForCohort(question, cohort));
  };

  const supportHrefFor = isStudentChat
    ? (question?: string) => supportRequestHref(question, activeConversationId)
    : undefined;

  // Sources of the answer the selected source belongs to.
  const citationsCount = selectedCitation
    ? messagesToRender.find((m) => m.citations?.includes(selectedCitation))?.citations?.length ?? 1
    : 0;
  const isEmpty = messagesToRender.length === 0 && !isGenerating && !isLoadingMessages;

  // Admin chat: answers of this session that carry the pipeline's flow, with their question.
  const tracedTurns = useMemo<TracedTurn[]>(() => {
    const turns: TracedTurn[] = [];
    messagesToRender.forEach((message, i) => {
      if (message.role !== "assistant" || !message.trace) return;
      const previous = messagesToRender[i - 1];
      turns.push({
        id: message.id,
        question: previous?.role === "user" ? previous.content : undefined,
        trace: message.trace,
      });
    });
    return turns;
  }, [messagesToRender]);
  const flowGraph = isAdminChat ? (
    <ChatFlowGraph key={activeConversationId ?? "new"} turns={tracedTurns} isGenerating={isGenerating} />
  ) : undefined;

  return (
    <div
      ref={containerRef}
      className={cn(
        "flex w-full h-full min-h-0 overflow-hidden bg-white dark:bg-[#071328]",
        activeDrag && "select-none"
      )}
    >
      {/* ========================================================= */}
      {/* COLUMN 1: Conversation History Sidebar (Hội thoại mới)    */}
      {/* Hidden on tablet/mobile; available as drawer              */}
      {/* ========================================================= */}
      <aside
        style={{ width: `${leftWidth}px` }}
        className="hidden lg:flex shrink-0 h-full flex-col min-w-0 overflow-hidden"
      >
        <ConversationSidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onRenameConversation={handleRenameConversation}
          onDeleteConversation={handleDeleteConversation}
          isLoading={isLoadingList}
          hasMore={Boolean(nextCursor)}
          isLoadingMore={isLoadingMore}
          onLoadMore={handleLoadMore}
          className="w-full border-r-0"
        />
      </aside>

      {/* ========================================================= */}
      {/* RESIZE SPLITTER: Left Sidebar <-> Central Workspace       */}
      {/* ========================================================= */}
      <ChatPanelResizeHandle
        side="left"
        isDragging={activeDrag === "left"}
        currentWidth={leftWidth}
        minWidth={MIN_LEFT_WIDTH}
        maxWidth={MAX_LEFT_WIDTH}
        defaultWidth={DEFAULT_LEFT_WIDTH}
        onPointerDown={(e) => handleStartDrag("left", e)}
        onDoubleClick={handleResetLeft}
        onKeyDown={(e) => handleHandleKeyDown("left", e)}
        label="Căn chỉnh độ rộng cột Hội thoại mới"
        className="hidden lg:flex"
      />

      {/* ========================================================= */}
      {/* COLUMN 3: Central Chat Workspace (Largest Width)          */}
      {/* ========================================================= */}
      <main className="flex-1 flex flex-col min-w-0 h-full bg-[#F5F8FD] dark:bg-[#071328]">
        {/* Header */}
        <AcademicChatHeader
          title={activeConversation?.title || DEFAULT_CONVERSATION_TITLE}
          onRenameTitle={
            activeConversation
              ? (newTitle) => handleRenameConversation(activeConversation.id, newTitle)
              : undefined
          }
          onToggleMobileConversations={() => setIsMobileConversationsOpen(true)}
          onToggleMobileCitations={() => setIsMobileCitationsOpen(true)}
          onClearMessages={activeConversation ? handleClearMessages : undefined}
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

        {notice && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 shrink-0"
          >
            <span className="min-w-0">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Đóng thông báo"
              className="p-0.5 rounded shrink-0 hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#F5F8FD] dark:bg-[#071328]">
          {isLoadingMessages && messagesToRender.length === 0 ? (
            <div role="status" className="flex-1 flex items-center justify-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
              <Loader2 className="w-4 h-4 animate-spin" />
              Đang tải tin nhắn...
            </div>
          ) : isEmpty ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6]">
                <Bot className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#07164F] dark:text-white">Bạn muốn hỏi gì về học vụ?</h2>
              <p className="max-w-md text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                Trợ lý trả lời từ câu hỏi thường gặp và tài liệu học vụ đã được duyệt, kèm nguồn trích dẫn. Nếu chưa có
                thông tin, trợ lý sẽ gợi ý bạn liên hệ cán bộ học vụ.
              </p>
            </div>
          ) : (
            <AcademicChatMessageList
              messages={messagesToRender}
              isGenerating={isGenerating}
              onSelectCitation={handleSelectCitation}
              onFeedback={handleFeedback}
              onOpenDocument={handleOpenDocument}
              onChooseCohort={handleChooseCohort}
              supportHrefFor={supportHrefFor}
              ticketConversationId={activeConversationId}
              suggestions={suggestions}
              onAsk={handleSelectQuestion}
            />
          )}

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
      {/* RESIZE SPLITTER: Central Workspace <-> FAQ / Citations    */}
      {/* ========================================================= */}
      <ChatPanelResizeHandle
        side="right"
        isDragging={activeDrag === "right"}
        currentWidth={rightWidth}
        minWidth={MIN_RIGHT_WIDTH}
        maxWidth={MAX_RIGHT_WIDTH}
        defaultWidth={DEFAULT_RIGHT_WIDTH}
        onPointerDown={(e) => handleStartDrag("right", e)}
        onDoubleClick={handleResetRight}
        onKeyDown={(e) => handleHandleKeyDown("right", e)}
        label="Căn chỉnh độ rộng cột Câu hỏi thường gặp"
        className="hidden xl:flex"
      />

      {/* ========================================================= */}
      {/* COLUMN 3: Right Citation & FAQ Panel (Câu hỏi thường gặp) */}
      {/* Visible on Desktop (>= 1280px / 1440px)                   */}
      {/* ========================================================= */}
      <aside
        style={{ width: `${rightWidth}px` }}
        className="hidden xl:flex shrink-0 h-full flex-col min-w-0 overflow-hidden"
      >
        <AcademicCitationPanel
          selectedCitation={selectedCitation}
          citationsCount={citationsCount}
          suggestions={suggestions}
          onSelectQuestion={handleSelectQuestion}
          onClearCitation={() => setSelectedCitation(null)}
          onOpenDocument={handleOpenDocument}
          supportHref={isStudentChat ? "/candidate/support" : undefined}
          topSlot={flowGraph}
          className="w-full border-l-0"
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
                aria-label="Đóng"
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
                isLoading={isLoadingList}
                hasMore={Boolean(nextCursor)}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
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
              suggestions={suggestions}
              onSelectQuestion={handleSelectQuestion}
              onClearCitation={() => setSelectedCitation(null)}
              onCloseMobile={() => setIsMobileCitationsOpen(false)}
              onOpenDocument={handleOpenDocument}
              supportHref={isStudentChat ? "/candidate/support" : undefined}
              topSlot={flowGraph}
              className="w-full flex-1"
            />
          </div>
        </div>
      )}
      <DocumentPreviewDialog target={preview} onClose={() => setPreview(null)} />
    </div>
  );
}
