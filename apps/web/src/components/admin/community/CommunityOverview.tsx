import React from "react";
import { AlertTriangle, OctagonAlert, ScanSearch, Tag, TrendingUp } from "lucide-react";
import { COMMUNITY_KPIS } from "@/data/adminCommunityMock";
import { cn } from "@/lib/utils";
import {
  CommunityDecisionsCard,
  CommunityHealthCard,
  CommunityTopicsCard,
} from "./CommunityInsightCards";
import { CommunityPlatformsCard } from "./CommunityPlatformsCard";
import { CommunityViolationsChart } from "./CommunityViolationsChart";
import { MUTED } from "./communityStyles";

const KPIS = [
  {
    title: "Tin nhắn đã quét",
    value: COMMUNITY_KPIS.scanned,
    growth: COMMUNITY_KPIS.scannedGrowth,
    note: "Tổng số tin đã quét",
    icon: ScanSearch,
    tone: "bg-blue-50 text-[#0866F5] dark:bg-blue-950/60 dark:text-[#238BFF]",
  },
  {
    title: "Tin bị gắn thẻ vi phạm",
    value: COMMUNITY_KPIS.flagged,
    note: "Mọi mức độ vi phạm",
    icon: Tag,
    tone: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
  },
  {
    title: "Sự cố đang mở",
    value: COMMUNITY_KPIS.openIncidents,
    note: "Chờ xử lý, kiểm duyệt",
    icon: AlertTriangle,
    tone: "bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400",
  },
  {
    title: "Nghiêm trọng",
    value: COMMUNITY_KPIS.critical,
    note: "Ưu tiên xử lý trước",
    icon: OctagonAlert,
    tone: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
  },
];

export function CommunityOverview() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white">
            Giám sát cộng đồng
          </h1>
          <p className={cn("mt-1 text-sm", MUTED)}>
            Theo dõi tin nhắn, vi phạm và trạng thái kết nối của các kênh cộng đồng sinh viên.
          </p>
        </div>
        <span className="shrink-0 self-start whitespace-nowrap rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 sm:self-center">
          Dữ liệu mẫu
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPIS.map(({ title, value, growth, note, icon: Icon, tone }) => (
          <div
            key={title}
            className="rounded-2xl border border-[#E3ECF8] bg-white p-4 shadow-sm dark:border-[#253B5B] dark:bg-[#101F38]"
          >
            <div className="flex items-center gap-3">
              <div className={cn("shrink-0 rounded-xl p-2.5", tone)}>
                <Icon className="h-5 w-5" />
              </div>
              <span className={cn("text-xs font-semibold", MUTED)}>{title}</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white">
                {value.toLocaleString("vi-VN")}
              </span>
              {growth && (
                <span className="inline-flex items-center rounded bg-emerald-50/80 px-1.5 py-0.5 text-xs font-semibold text-emerald-600 dark:bg-emerald-950/40 dark:text-[#00D49A]">
                  <TrendingUp className="mr-0.5 h-3 w-3" />
                  {growth}
                </span>
              )}
            </div>
            <p
              className={cn(
                "mt-3 border-t border-[#F0F5FD] pt-2.5 text-[11px] dark:border-[#1E3252]",
                MUTED
              )}
            >
              {note}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <CommunityViolationsChart />
        </div>
        <div className="min-w-0 xl:col-span-5">
          <CommunityPlatformsCard />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <CommunityHealthCard />
        <CommunityTopicsCard />
        <CommunityDecisionsCard />
      </div>
    </div>
  );
}
