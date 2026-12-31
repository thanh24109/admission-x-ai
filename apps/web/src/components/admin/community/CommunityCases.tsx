"use client";

import React, { useMemo, useState } from "react";
import { COMMUNITY_CASES } from "@/data/communityCasesMock";
import { useAuth } from "@/lib/authContext";
import {
  CATEGORY_LABELS,
  PLATFORM_LABELS,
  selectCases,
  STATUS_LABELS,
  summarizeCases,
  timeAgo,
  type CaseFilters,
  type CommunityCase,
} from "@/lib/communityCases";
import { cn } from "@/lib/utils";
import { SeverityBadge, StatusBadge } from "./CommunityCaseBadges";
import { CommunityCaseDialog } from "./CommunityCaseDialog";
import { CARD, CARD_TITLE, MUTED, SELECT } from "./communityStyles";

const NO_FILTERS: CaseFilters = { sort: "severity", days: null, status: "all", platform: "all" };

export function CommunityCases() {
  const { user } = useAuth();
  // Changes live in this page only: there is no API for cases yet.
  const [cases, setCases] = useState(COMMUNITY_CASES);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);

  const visible = useMemo(() => selectCases(cases, filters), [cases, filters]);
  const summary = summarizeCases(visible);
  const setFilter = (patch: Partial<CaseFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));

  const update = (next: CommunityCase) =>
    setCases((current) => current.map((item) => (item.id === next.id ? next : item)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white">
            Cộng đồng
          </h1>
          <p className={cn("mt-1 text-sm", MUTED)}>
            Xem và xử lý các trường hợp vi phạm mà AI kiểm duyệt đã gắn cờ.
          </p>
        </div>
        <span className="shrink-0 self-start whitespace-nowrap rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 sm:self-center">
          Dữ liệu mẫu
        </span>
      </div>

      <section className={CARD}>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div>
            <h2 className={CARD_TITLE}>Case cần Admin xem</h2>
            <p className={cn("mt-1 text-xs", MUTED)} aria-live="polite">
              <strong className="text-[#07164F] dark:text-white">{summary.total}</strong> case ·{" "}
              <strong className="text-[#07164F] dark:text-white">{summary.critical}</strong> nghiêm
              trọng · <strong className="text-[#07164F] dark:text-white">{summary.unhandled}</strong>{" "}
              chưa ai xử lý
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Sắp xếp"
              className={SELECT}
              value={filters.sort}
              onChange={(event) => setFilter({ sort: event.target.value as CaseFilters["sort"] })}
            >
              <option value="severity">Theo mức độ</option>
              <option value="newest">Mới nhất</option>
              <option value="risk">Rủi ro cao nhất</option>
            </select>
            <select
              aria-label="Thời gian"
              className={SELECT}
              value={filters.days ?? ""}
              onChange={(event) =>
                setFilter({ days: event.target.value ? Number(event.target.value) : null })
              }
            >
              <option value="">Mọi thời gian</option>
              <option value="1">24 giờ qua</option>
              <option value="7">7 ngày qua</option>
              <option value="30">30 ngày qua</option>
            </select>
            <select
              aria-label="Trạng thái"
              className={SELECT}
              value={filters.status}
              onChange={(event) =>
                setFilter({ status: event.target.value as CaseFilters["status"] })
              }
            >
              <option value="all">Mọi trạng thái</option>
              {Object.entries(STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Nền tảng"
              className={SELECT}
              value={filters.platform}
              onChange={(event) =>
                setFilter({ platform: event.target.value as CaseFilters["platform"] })
              }
            >
              <option value="all">Mọi nền tảng</option>
              {Object.entries(PLATFORM_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm font-semibold text-[#07164F] dark:text-white">
              Không có case nào khớp bộ lọc
            </p>
            <button
              type="button"
              onClick={() => setFilters(NO_FILTERS)}
              className="mt-2 text-xs font-semibold text-[#0866F5] hover:underline dark:text-[#5AA9FF]"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <ul className="mt-5 grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {visible.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(item.id)}
                  className="flex h-full w-full flex-col rounded-xl border border-[#E3ECF8] p-4 text-left transition-colors hover:border-[#0866F5] hover:bg-[#F4F9FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] dark:border-[#253B5B] dark:hover:border-[#238BFF] dark:hover:bg-[#142640]"
                >
                  <span className="flex w-full items-start justify-between gap-2">
                    <span className="text-sm font-bold text-[#07164F] dark:text-white">
                      {CATEGORY_LABELS[item.category]}
                    </span>
                    <StatusBadge status={item.status} />
                  </span>
                  <span className={cn("mt-1.5 line-clamp-1 text-xs", MUTED)}>
                    {item.messages[0].text}
                  </span>
                  <span className="mt-3 flex w-full items-center gap-2 text-xs">
                    <SeverityBadge severity={item.severity} />
                    <span className="min-w-0 truncate font-semibold text-[#07164F] dark:text-[#F1F6FF]">
                      {item.member}
                    </span>
                  </span>
                  <span className={cn("mt-2 text-xs", MUTED)}>
                    {PLATFORM_LABELS[item.platform]} · {item.messages.length} tin · rủi ro{" "}
                    {item.risk}% · {timeAgo(item.minutesAgo)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CommunityCaseDialog
        item={cases.find((item) => item.id === openId) ?? null}
        actor={user?.name ?? "Quản trị viên"}
        onChange={update}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
