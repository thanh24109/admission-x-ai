"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, Inbox, Plus, RefreshCw } from "lucide-react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import {
  CARD,
  ErrorBanner,
  KindBadge,
  LoadingBlock,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  StatusBadge,
  errorText,
  useTicketService,
} from "@/components/tickets/TicketUi";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/tickets";
import type { TicketPage } from "@/lib/tickets";

const FILTERS = [
  { value: "", label: "Tất cả" },
  { value: "active", label: "Đang mở" },
  { value: "waiting_student", label: "Cần bổ sung" },
  { value: "answered", label: "Đã trả lời" },
  { value: "closed", label: "Đã đóng" },
];

const PAGE_SIZE = 20;

export default function CandidateSupportPage() {
  const service = useTicketService();
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<TicketPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await service.listMine({ status: filter || undefined, page, pageSize: PAGE_SIZE }));
    } catch (err) {
      setError(errorText(err, "Không tải được danh sách yêu cầu."));
    } finally {
      setLoading(false);
    }
  }, [service, filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <CandidateLayout>
      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
        <Link href="/candidate" className="hover:text-[#0866D9] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Về Tổng quan</span>
        </Link>
        <span>/</span>
        <span className="text-[#0B1D49] dark:text-white font-medium">Yêu cầu hỗ trợ</span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-4">
        <div>
          <h1 className="text-xl font-bold text-[#0B1D49] dark:text-white">Yêu cầu hỗ trợ</h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5 max-w-xl">
            Gửi yêu cầu tới phòng Đào tạo, phòng Công tác sinh viên hoặc Trung tâm CNTT khi chatbot
            chưa giải đáp được. Cán bộ trả lời ngay trong trang này.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button type="button" onClick={() => void load()} className={SECONDARY_BUTTON} aria-label="Tải lại">
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          </button>
          <Link href="/candidate/support/new" className={PRIMARY_BUTTON}>
            <Plus className="w-4 h-4" />
            Gửi yêu cầu mới
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4" role="tablist" aria-label="Lọc theo trạng thái">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={filter === item.value}
            onClick={() => {
              setFilter(item.value);
              setPage(1);
            }}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
              filter === item.value
                ? "bg-[#0866D9] text-white"
                : "bg-white dark:bg-[#0A1730] text-[#64748B] dark:text-[#94A3B8] border border-[#E3ECF8] dark:border-[#1E3250] hover:text-[#0B1D49] dark:hover:text-white"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <section className={cn(CARD, "overflow-hidden")}>
        {loading && !data ? (
          <LoadingBlock />
        ) : data && data.items.length === 0 ? (
          <div className="flex flex-col items-center text-center px-6 py-14">
            <div className="w-12 h-12 rounded-2xl bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866D9] flex items-center justify-center mb-3">
              <Inbox className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-[#0B1D49] dark:text-white">
              {filter ? "Không có yêu cầu nào ở trạng thái này" : "Bạn chưa gửi yêu cầu nào"}
            </p>
            <p className="text-xs text-[#64748B] mt-1 max-w-sm">
              Hãy hỏi chatbot trước; nếu câu trả lời chưa đủ, gửi yêu cầu để cán bộ phụ trách xử lý.
            </p>
            {!filter && (
              <Link href="/candidate/support/new" className={cn(PRIMARY_BUTTON, "mt-4")}>
                <Plus className="w-4 h-4" />
                Gửi yêu cầu đầu tiên
              </Link>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#EEF3FA] dark:divide-[#16294A]">
            {data?.items.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/candidate/support/${ticket.id}`}
                  className="flex items-center gap-4 px-4 sm:px-5 py-4 hover:bg-[#F7FAFE] dark:hover:bg-[#0F2140] transition-colors"
                >
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full shrink-0",
                      ticket.unread ? "bg-[#0866D9]" : "bg-transparent"
                    )}
                    aria-label={ticket.unread ? "Có cập nhật mới" : undefined}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-[11px] text-[#64748B]">{ticket.code}</span>
                      <StatusBadge status={ticket.status} viewer="student" />
                      {ticket.kind === "confidential" && <KindBadge kind={ticket.kind} />}
                    </div>
                    <p
                      className={cn(
                        "text-sm truncate text-[#0B1D49] dark:text-white",
                        ticket.unread ? "font-bold" : "font-medium"
                      )}
                    >
                      {ticket.subject}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                      {ticket.requestTypeLabel} · {ticket.unitName} · cập nhật {timeAgo(ticket.updatedAt)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 mt-4 text-xs text-[#64748B]">
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </button>
          <span>
            Trang {page}/{pages}
          </span>
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </button>
        </div>
      )}
    </CandidateLayout>
  );
}
