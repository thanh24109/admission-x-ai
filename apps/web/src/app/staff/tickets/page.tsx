"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Inbox, Loader2, RefreshCw, Search, UserCheck, Users } from "lucide-react";
import {
  CARD,
  ErrorBanner,
  INPUT,
  KindBadge,
  LoadingBlock,
  PriorityBadge,
  SECONDARY_BUTTON,
  SlaChip,
  StatusBadge,
  errorText,
  useTicketService,
} from "@/components/tickets/TicketUi";
import { cn } from "@/lib/utils";
import { STAFF_STATUS_FILTERS, timeAgo } from "@/lib/tickets";
import type { StaffStats, TicketCatalog, TicketPage } from "@/lib/tickets";
import type { StaffQueueFilter } from "@/services/ticketService";

const PAGE_SIZE = 20;

export default function StaffTicketsPage() {
  const service = useTicketService();
  const [catalog, setCatalog] = useState<TicketCatalog | null>(null);
  const [stats, setStats] = useState<StaffStats | null>(null);
  const [data, setData] = useState<TicketPage | null>(null);
  const [filter, setFilter] = useState<StaffQueueFilter>({ status: "active" });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [taking, setTaking] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [queue, numbers] = await Promise.all([
        service.queue({ ...filter, page, pageSize: PAGE_SIZE }),
        service.stats(),
      ]);
      setData(queue);
      setStats(numbers);
      setError(null);
    } catch (err) {
      setError(errorText(err, "Không tải được hàng đợi."));
    } finally {
      setLoading(false);
    }
  }, [service, filter, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    service.catalog().then(setCatalog).catch(() => undefined);
  }, [service]);

  // Search waits for the typing to stop.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter((prev) => (prev.q === search ? prev : { ...prev, q: search || undefined }));
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const update = (changes: Partial<StaffQueueFilter>) => {
    setFilter((prev) => ({ ...prev, ...changes }));
    setPage(1);
  };

  const take = async (id: string) => {
    setTaking(id);
    try {
      await service.take(id);
      await load();
    } catch (err) {
      setError(errorText(err, "Không nhận được ticket."));
    } finally {
      setTaking(null);
    }
  };

  const units = catalog?.units.filter((u) => stats?.units.includes(u.code)) ?? [];
  const types = (catalog?.types ?? []).filter(
    (t) => (filter.unit ? t.unit === filter.unit : stats?.units.includes(t.unit))
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const active = stats
    ? ["open", "in_progress", "waiting_student", "answered"].reduce(
        (sum, s) => sum + (stats.byStatus[s] ?? 0),
        0
      )
    : 0;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#07164F] dark:text-white">Yêu cầu hỗ trợ</h1>
          <p className="text-sm text-[#667DAA] dark:text-[#9CB1D3] mt-0.5">
            Ticket sinh viên gửi tới{" "}
            {units.length > 0 ? units.map((u) => u.name).join(", ") : "bộ phận của bạn"}. Quá hạn và
            sắp đến hạn được xếp lên đầu.
          </p>
        </div>
        <button type="button" onClick={() => void load()} className={SECONDARY_BUTTON}>
          <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          Tải lại
        </button>
      </div>

      {/* Numbers double as quick filters. */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Đang mở"
          value={active}
          icon={Inbox}
          selected={filter.status === "active" && !filter.assigned && !filter.overdue}
          onClick={() => update({ status: "active", assigned: undefined, overdue: undefined })}
        />
        <StatCard
          label="Chưa ai nhận"
          value={stats?.unassigned ?? 0}
          icon={Users}
          selected={filter.assigned === "unassigned"}
          onClick={() => update({ status: "active", assigned: "unassigned", overdue: undefined })}
        />
        <StatCard
          label="Của tôi"
          value={stats?.mine ?? 0}
          icon={UserCheck}
          selected={filter.assigned === "me"}
          onClick={() => update({ status: "active", assigned: "me", overdue: undefined })}
        />
        <StatCard
          label="Quá hạn"
          value={stats?.overdue ?? 0}
          icon={AlertTriangle}
          danger={(stats?.overdue ?? 0) > 0}
          selected={Boolean(filter.overdue)}
          onClick={() => update({ status: "active", assigned: undefined, overdue: true })}
        />
      </div>

      <div className={cn(CARD, "p-4 flex flex-col lg:flex-row gap-3")}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
          <input
            className={cn(INPUT, "pl-9")}
            placeholder="Tìm theo mã ticket hoặc tiêu đề…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Tìm ticket"
          />
        </div>
        <select
          className={cn(INPUT, "lg:w-44")}
          value={filter.status ?? "active"}
          onChange={(e) => update({ status: e.target.value })}
          aria-label="Trạng thái"
        >
          {STAFF_STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {units.length > 1 && (
          <select
            className={cn(INPUT, "lg:w-48")}
            value={filter.unit ?? ""}
            onChange={(e) => update({ unit: e.target.value || undefined, requestType: undefined })}
            aria-label="Bộ phận"
          >
            <option value="">Tất cả bộ phận</option>
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.name}
              </option>
            ))}
          </select>
        )}
        <select
          className={cn(INPUT, "lg:w-56")}
          value={filter.requestType ?? ""}
          onChange={(e) => update({ requestType: e.target.value || undefined })}
          aria-label="Loại yêu cầu"
        >
          <option value="">Tất cả loại yêu cầu</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onClose={() => setError(null)} />}

      <section className={cn(CARD, "overflow-hidden")}>
        {loading && !data ? (
          <LoadingBlock />
        ) : data && data.items.length === 0 ? (
          <div className="flex flex-col items-center text-center py-14">
            <Inbox className="w-8 h-8 text-[#94A3B8] mb-3" />
            <p className="text-sm font-semibold text-[#07164F] dark:text-white">Không có ticket nào</p>
            <p className="text-xs text-[#667DAA] mt-1">Hàng đợi trống với bộ lọc hiện tại.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7FAFE] dark:bg-[#0D1D38] text-[11px] uppercase tracking-wide text-[#667DAA]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Ticket</th>
                  <th className="px-4 py-3 font-semibold">Sinh viên</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 font-semibold">Hạn xử lý</th>
                  <th className="px-4 py-3 font-semibold">Người xử lý</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3FA] dark:divide-[#16294A]">
                {data?.items.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className={cn(
                      "hover:bg-[#F7FAFE] dark:hover:bg-[#0F2140] transition-colors",
                      ticket.overdue && "bg-rose-50/40 dark:bg-rose-500/5"
                    )}
                  >
                    <td className="px-4 py-3 max-w-[380px]">
                      <Link href={`/staff/tickets/${ticket.id}`} className="block group">
                        <span className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span className="font-mono text-[11px] text-[#667DAA]">{ticket.code}</span>
                          {ticket.kind !== "inquiry" && ticket.kind !== "request" && (
                            <KindBadge kind={ticket.kind} />
                          )}
                          <PriorityBadge priority={ticket.priority} />
                        </span>
                        <span className="block text-sm font-semibold text-[#07164F] dark:text-white truncate group-hover:text-[#0866F5]">
                          {ticket.subject}
                        </span>
                        <span className="block text-[11px] text-[#667DAA] truncate">
                          {ticket.requestTypeLabel}
                          {units.length > 1 && ` · ${ticket.unitName}`} · {timeAgo(ticket.createdAt)}
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-medium text-[#07164F] dark:text-white">
                        {ticket.student?.name ?? "—"}
                      </span>
                      <span className="block text-[11px] text-[#667DAA]">
                        {[ticket.student?.code, ticket.student?.className].filter(Boolean).join(" · ")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={ticket.status} viewer="staff" />
                    </td>
                    <td className="px-4 py-3">
                      <SlaChip ticket={ticket} />
                    </td>
                    <td className="px-4 py-3 text-[#07164F] dark:text-white">
                      {ticket.assignee?.name ?? <span className="text-[#94A3B8]">Chưa nhận</span>}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {!ticket.assignee && ticket.status !== "closed" && ticket.status !== "cancelled" ? (
                        <button
                          type="button"
                          className={SECONDARY_BUTTON}
                          disabled={taking === ticket.id}
                          onClick={() => void take(ticket.id)}
                        >
                          {taking === ticket.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          Nhận xử lý
                        </button>
                      ) : (
                        <Link href={`/staff/tickets/${ticket.id}`} className={SECONDARY_BUTTON}>
                          Mở
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-xs text-[#667DAA]">
          <button
            type="button"
            className={SECONDARY_BUTTON}
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </button>
          <span>
            Trang {page}/{pages} · {data?.total} ticket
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
    </>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  selected,
  danger,
  onClick,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
  selected: boolean;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        CARD,
        "p-4 text-left transition-colors",
        selected ? "ring-2 ring-[#0866F5] border-transparent" : "hover:border-[#9DC0EE]"
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#667DAA] dark:text-[#9CB1D3]">{label}</span>
        <Icon className={cn("w-4 h-4", danger ? "text-rose-500" : "text-[#0866F5]")} />
      </div>
      <p
        className={cn(
          "text-2xl font-bold mt-1 tabular-nums",
          danger ? "text-rose-600 dark:text-rose-400" : "text-[#07164F] dark:text-white"
        )}
      >
        {value}
      </p>
    </button>
  );
}
