"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Clock, Loader2, MessageSquare } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { ApiError } from "@/lib/apiClient";
import { createChatService } from "@/services/chatService";
import type { AcademicConversation } from "@/types/chat";

/** The signed-in user's saved conversations, each opening in the chat at `chatPath`. */
export function ConversationHistoryList({ chatPath }: { chatPath: string }) {
  const { authFetch } = useAuth();
  const service = useMemo(() => createChatService(authFetch), [authFetch]);
  const [items, setItems] = useState<AcademicConversation[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    service
      .listConversations()
      .then((page) => {
        setItems(page.items);
        setNextCursor(page.nextCursor);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Không tải được lịch sử hội thoại."));
  }, [service]);

  const loadMore = async () => {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await service.listConversations(nextCursor);
      setItems((prev) => [...(prev ?? []), ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tải được lịch sử hội thoại.");
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-6 sm:p-8 shadow-2xs">
      <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="w-10 h-10 rounded-xl bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] flex items-center justify-center">
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[#07164F] dark:text-white">Lịch sử hội thoại học vụ</h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Các cuộc trò chuyện đã lưu của bạn</p>
        </div>
      </div>

      {error && <p className="mt-5 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      {items === null && !error && (
        <p className="mt-5 flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Đang tải...
        </p>
      )}
      {items !== null && items.length === 0 && (
        <p className="mt-5 text-xs text-[#64748B] dark:text-[#94A3B8]">
          Bạn chưa có cuộc trò chuyện nào.{" "}
          <Link href={chatPath} className="font-semibold text-[#0866F5] hover:underline">
            Bắt đầu hỏi đáp
          </Link>
        </p>
      )}

      <div className="mt-5 space-y-3">
        {items?.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <MessageSquare className="w-4 h-4 text-[#0866F5] shrink-0" />
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-[#07164F] dark:text-white truncate">{item.title}</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {item.updatedAt} • {item.messageCount} tin nhắn
                </p>
              </div>
            </div>
            <Link
              href={`${chatPath}?conversation=${item.id}`}
              className="text-xs font-semibold text-[#0866F5] hover:underline shrink-0 ml-3"
            >
              Mở lại →
            </Link>
          </div>
        ))}
      </div>

      {nextCursor && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loadingMore}
          className="mt-4 w-full h-9 rounded-xl text-xs font-semibold text-[#0866F5] hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] disabled:opacity-60 cursor-pointer"
        >
          {loadingMore ? "Đang tải..." : "Tải thêm"}
        </button>
      )}
    </div>
  );
}
