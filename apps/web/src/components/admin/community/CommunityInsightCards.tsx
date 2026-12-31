"use client";

import React, { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import {
  COMMUNITY_DECISIONS,
  COMMUNITY_HEALTH,
  COMMUNITY_TOPICS,
  COMMUNITY_TOP_VIOLATION,
} from "@/data/adminCommunityMock";
import { cn } from "@/lib/utils";
import { CARD, CARD_TITLE, MUTED } from "./communityStyles";

const STRONG = "font-bold text-[#07164F] dark:text-white";
const TILE = "rounded-xl bg-[#F4F9FF] p-3.5 dark:bg-[#0B1930]";

export function CommunityHealthCard() {
  return (
    <section className={cn(CARD, "h-full")}>
      <h2 className={CARD_TITLE}>Sức khỏe cộng đồng (24 giờ)</h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {[
          { label: "Thành viên hoạt động", value: COMMUNITY_HEALTH.activeMembers },
          { label: "Thành viên mới", value: COMMUNITY_HEALTH.newMembers },
        ].map((item) => (
          <div key={item.label} className={TILE}>
            <p className={cn("text-xl", STRONG)}>{item.value}</p>
            <p className={cn("mt-1 text-xs", MUTED)}>{item.label}</p>
          </div>
        ))}
      </div>
      <dl className="mt-3 divide-y divide-[#F0F5FD] dark:divide-[#1E3252]">
        {COMMUNITY_HEALTH.rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between py-3 text-xs">
            <dt className={MUTED}>{row.label}</dt>
            <dd className={STRONG}>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CommunityTopicsCard() {
  const max = Math.max(...COMMUNITY_TOPICS.map((topic) => topic.count));
  return (
    <section className={cn(CARD, "h-full")}>
      <h2 className={CARD_TITLE}>Chủ đề đang bàn</h2>
      <div className={cn("mt-2 flex gap-4 text-xs font-medium", MUTED)}>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#0866F5]" /> Bình thường
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F43F5E]" /> Có tin bị gắn cờ
        </span>
      </div>
      <ul className="mt-4 space-y-3.5">
        {COMMUNITY_TOPICS.map((topic) => (
          <li key={topic.name} className="flex items-center gap-3 text-xs">
            <span className="w-32 shrink-0 truncate font-medium text-[#07164F] dark:text-[#F1F6FF]">
              {topic.name}
            </span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EDF2F9] dark:bg-[#1C2E4A]">
              <span
                className={cn(
                  "block h-full rounded-full",
                  topic.flagged ? "bg-[#F43F5E]" : "bg-[#0866F5]"
                )}
                style={{ width: `${(topic.count / max) * 100}%` }}
              />
            </span>
            <span className={cn("w-4 text-right", STRONG)}>{topic.count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CommunityDecisionsCard() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const total = COMMUNITY_DECISIONS.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className={cn(CARD, "flex h-full flex-col")}>
      <h2 className={CARD_TITLE}>Phân loại quyết định</h2>
      <div className="mt-3 flex flex-1 flex-wrap items-center justify-center gap-5">
        <div className="relative h-[160px] w-[160px] shrink-0">
          {mounted && (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={COMMUNITY_DECISIONS}
                  dataKey="count"
                  nameKey="name"
                  isAnimationActive={false}
                  innerRadius={52}
                  outerRadius={76}
                  startAngle={90}
                  endAngle={-270}
                  strokeWidth={0}
                >
                  {COMMUNITY_DECISIONS.map((item) => (
                    <Cell key={item.name} fill={item.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className={cn("text-lg leading-none", STRONG)}>
              {total.toLocaleString("vi-VN")}
            </span>
            <span className={cn("mt-1 text-[11px]", MUTED)}>tin nhắn</span>
          </div>
        </div>
        <ul className="min-w-[140px] flex-1 space-y-3">
          {COMMUNITY_DECISIONS.map((item) => (
            <li key={item.name} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-medium text-[#07164F] dark:text-[#F1F6FF]">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                {item.name}
              </span>
              <span className={STRONG}>{item.count.toLocaleString("vi-VN")}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className={cn(TILE, "mt-4 flex items-center justify-between gap-3 text-xs")}>
        <div>
          <p className={MUTED}>Nhóm vi phạm nhiều nhất</p>
          <p className={cn("mt-1", STRONG)}>{COMMUNITY_TOP_VIOLATION.name}</p>
        </div>
        <span className={STRONG}>{COMMUNITY_TOP_VIOLATION.count} tin</span>
      </div>
    </section>
  );
}
