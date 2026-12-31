"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTheme } from "next-themes";
import {
  COMMUNITY_PLATFORMS,
  hourlyActivity,
  type CommunityPlatformId,
  type HourlyActivity,
} from "@/data/adminCommunityMock";
import { cn } from "@/lib/utils";
import { CARD, CARD_TITLE, MUTED, SELECT } from "./communityStyles";

const SCANNED = "#0866F5";
const VIOLATIONS = "#F43F5E";

export function CommunityViolationsChart() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [hours, setHours] = useState<24 | 48>(48);
  const [platform, setPlatform] = useState<CommunityPlatformId | "all">("all");
  useEffect(() => setMounted(true), []);

  // The same hour appears twice in 48 hours, so points are placed by index, not by label.
  const data = useMemo(
    () => hourlyActivity(hours, platform).map((point, index) => ({ ...point, index })),
    [hours, platform]
  );

  const isDark = resolvedTheme === "dark";
  const axisLine = { stroke: isDark ? "#253B5B" : "#E2E8F0" };
  const tick = { fill: isDark ? "#9CB1D3" : "#667DAA", fontSize: 11, fontWeight: 500 };

  return (
    <section className={cn(CARD, "flex h-full flex-col")}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className={CARD_TITLE}>Vi phạm theo giờ</h2>
          <div className={cn("mt-2 flex items-center gap-4 text-xs font-medium", MUTED)}>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: VIOLATIONS }} />
              Vi phạm
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SCANNED }} />
              Đã quét
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Khoảng thời gian"
            className={SELECT}
            value={hours}
            onChange={(event) => setHours(Number(event.target.value) as 24 | 48)}
          >
            <option value={24}>24 giờ qua</option>
            <option value={48}>48 giờ qua</option>
          </select>
          <select
            aria-label="Nền tảng"
            className={SELECT}
            value={platform}
            onChange={(event) => setPlatform(event.target.value as CommunityPlatformId | "all")}
          >
            <option value="all">Tất cả nền tảng</option>
            {COMMUNITY_PLATFORMS.filter((item) => item.connected).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 min-h-[280px] w-full flex-1">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%" minHeight={280}>
            <AreaChart data={data} margin={{ top: 10, right: 10, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="communityScanned" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={SCANNED} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={SCANNED} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="communityViolations" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={VIOLATIONS} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={VIOLATIONS} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={isDark ? "#1C2E4A" : "#EDF2F9"}
              />
              <XAxis
                dataKey="index"
                interval={hours === 48 ? 7 : 3}
                tickFormatter={(index: number) => data[index]?.hour ?? ""}
                tickLine={false}
                axisLine={axisLine}
                tick={tick}
              />
              <YAxis
                domain={[0, 20]}
                ticks={[0, 5, 10, 15, 20]}
                tickLine={false}
                axisLine={false}
                tick={tick}
              />
              <Tooltip
                cursor={{ stroke: isDark ? "#3B5680" : "#CBD5E1", strokeWidth: 1 }}
                content={({ active, payload }) => {
                  const point = active
                    ? (payload?.[0]?.payload as HourlyActivity | undefined)
                    : undefined;
                  if (!point) return null;
                  return (
                    <div className="rounded-xl border border-[#E3ECF8] bg-white px-3 py-2 text-xs text-[#07164F] shadow-lg dark:border-[#253B5B] dark:bg-[#0B1930] dark:text-white">
                      <p className="mb-1 font-bold">{point.hour}</p>
                      <p>Đã quét: {point.scanned}</p>
                      <p>Vi phạm: {point.violations}</p>
                    </div>
                  );
                }}
              />
              <Area
                type="linear"
                isAnimationActive={false}
                dataKey="scanned"
                stroke={SCANNED}
                strokeWidth={2}
                fill="url(#communityScanned)"
                activeDot={{ r: 4, fill: SCANNED, stroke: "#FFFFFF", strokeWidth: 2 }}
              />
              <Area
                type="linear"
                isAnimationActive={false}
                dataKey="violations"
                stroke={VIOLATIONS}
                strokeWidth={2}
                fill="url(#communityViolations)"
                activeDot={{ r: 4, fill: VIOLATIONS, stroke: "#FFFFFF", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[280px] animate-pulse rounded-xl bg-slate-50 dark:bg-slate-900/20" />
        )}
      </div>
    </section>
  );
}
