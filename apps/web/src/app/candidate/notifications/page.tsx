"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell, BellOff, CheckCheck, Loader2 } from "lucide-react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import {
  CARD,
  ErrorBanner,
  LoadingBlock,
  errorText,
  useTicketService,
} from "@/components/tickets/TicketUi";
import { cn } from "@/lib/utils";
import { formatDateTime, timeAgo } from "@/lib/tickets";
import type { TicketNotification } from "@/lib/tickets";

/** In-app notifications of the student's support tickets (decision: no e-mail for now). */
export default function CandidateNotificationsPage() {
  const service = useTicketService();
  const [items, setItems] = useState<TicketNotification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await service.notifications();
      setItems(data.items);
      setUnread(data.unread);
      setError(null);
    } catch (err) {
      setError(errorText(err, "Không tải được thông báo."));
    }
  }, [service]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAll = async () => {
    setMarking(true);
    try {
      await service.markNotificationsRead();
      await load();
    } catch (err) {
      setError(errorText(err, "Không đánh dấu được."));
    } finally {
      setMarking(false);
    }
  };

  return (
    <CandidateLayout>
      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
        <Link href="/candidate" className="hover:text-[#0866D9] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về Tổng quan</span>
        </Link>
        <span>/</span>
        <span className="text-[#0B1D49] dark:text-white font-medium">Thông báo</span>
      </div>

      <div className={cn(CARD, "p-6 sm:p-8")}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866D9] dark:text-[#388BFD] flex items-center justify-center">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0B1D49] dark:text-white">Thông báo</h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Cập nhật về các yêu cầu hỗ trợ bạn đã gửi
                {unread > 0 && ` · ${unread} chưa đọc`}
              </p>
            </div>
          </div>
          {unread > 0 && (
            <button
              type="button"
              disabled={marking}
              onClick={() => void markAll()}
              className="inline-flex items-center gap-1.5 text-xs text-[#0866D9] font-medium hover:underline disabled:opacity-50"
            >
              {marking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCheck className="w-3.5 h-3.5" />}
              Đánh dấu tất cả đã đọc
            </button>
          )}
        </div>

        {error && (
          <div className="mt-4">
            <ErrorBanner message={error} />
          </div>
        )}

        {!items && !error && <LoadingBlock />}

        {items && items.length === 0 && (
          <div className="flex flex-col items-center text-center py-14">
            <BellOff className="w-8 h-8 text-[#94A3B8] mb-3" />
            <p className="text-sm font-semibold text-[#0B1D49] dark:text-white">Chưa có thông báo</p>
            <p className="text-xs text-[#64748B] mt-1">
              Khi cán bộ trả lời hoặc cần bạn bổ sung, thông báo sẽ hiện ở đây.
            </p>
          </div>
        )}

        {items && items.length > 0 && (
          <ul className="mt-5 space-y-3">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/candidate/support/${item.ticketId}`}
                  className={cn(
                    "block p-4 rounded-xl border transition-colors",
                    item.read
                      ? "bg-white dark:bg-[#0A1730] border-slate-100 dark:border-slate-800 hover:bg-[#F7FAFE] dark:hover:bg-[#0F2140]"
                      : "bg-[#F4F8FD] dark:bg-[#12223C] border-[#0866D9]/30 hover:border-[#0866D9]/60"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold text-[#0B1D49] dark:text-white flex items-center gap-2">
                      {!item.read && <span className="w-2 h-2 rounded-full bg-[#0866D9] shrink-0" />}
                      {item.message}
                    </p>
                    <time
                      dateTime={item.createdAt}
                      title={formatDateTime(item.createdAt)}
                      className="text-[11px] text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap"
                    >
                      {timeAgo(item.createdAt)}
                    </time>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1.5 truncate">
                    <span className="font-mono">{item.ticketCode}</span> · {item.ticketSubject}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </CandidateLayout>
  );
}
