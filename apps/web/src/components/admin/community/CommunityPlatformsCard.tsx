"use client";

import React, { useState } from "react";
import { Gamepad2, Globe, MessageCircle, RefreshCw, Send, Zap } from "lucide-react";
import { COMMUNITY_PLATFORMS, type CommunityPlatformId } from "@/data/adminCommunityMock";
import { cn } from "@/lib/utils";
import { CARD, CARD_TITLE, MUTED, SELECT } from "./communityStyles";

const LOGOS: Record<CommunityPlatformId, { color: string; mark: React.ReactNode }> = {
  discord: { color: "#5865F2", mark: <Gamepad2 className="h-4 w-4" /> },
  telegram: { color: "#229ED9", mark: <Send className="h-4 w-4" /> },
  zalo: { color: "#0068FF", mark: <span className="text-[10px] font-bold">Zalo</span> },
  messenger: { color: "#A033FF", mark: <MessageCircle className="h-4 w-4" /> },
  web: { color: "#475569", mark: <Globe className="h-4 w-4" /> },
};

const BUTTON =
  "inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]";

export function CommunityPlatformsCard() {
  const [message, setMessage] = useState("");
  const notConnected = (name: string) =>
    setMessage(`Đây là giao diện mẫu, chưa kết nối ${name} nên chưa quét được tin thật.`);

  return (
    <section className={cn(CARD, "flex h-full flex-col")}>
      <h2 className={CARD_TITLE}>Kết nối nền tảng</h2>
      <p className={cn("mt-1 text-xs", MUTED)}>Trạng thái giám sát theo từng nền tảng</p>

      <ul className="mt-3 flex-1 divide-y divide-[#F0F5FD] dark:divide-[#1E3252]">
        {COMMUNITY_PLATFORMS.map((platform) => (
          <li key={platform.id} className="flex items-center gap-3 py-2.5">
            <span
              aria-hidden
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white"
              style={{ backgroundColor: LOGOS[platform.id].color }}
            >
              {LOGOS[platform.id].mark}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#07164F] dark:text-white">{platform.name}</p>
              <p className={cn("mt-0.5 break-words text-[11px]", MUTED)}>{platform.detail}</p>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold",
                platform.connected
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                  : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400"
              )}
            >
              {platform.connected ? "Đang hoạt động" : "Chưa cấu hình"}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F5FD] pt-4 dark:border-[#1E3252]">
        <label className={cn("flex items-center gap-2 text-xs", MUTED)}>
          Mỗi lần quét
          <select className={SELECT} defaultValue="100">
            <option value="50">50 tin</option>
            <option value="100">100 tin</option>
            <option value="200">200 tin</option>
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => notConnected("Discord")}
            className={cn(BUTTON, "bg-[#0866F5] text-white hover:bg-[#0757D1]")}
          >
            <Zap className="h-3.5 w-3.5" />
            Quét Discord
          </button>
          <button
            type="button"
            onClick={() => notConnected("Telegram")}
            className={cn(
              BUTTON,
              "border border-[#E3ECF8] text-[#07164F] hover:bg-[#F0F5FD] dark:border-[#253B5B] dark:text-[#F1F6FF] dark:hover:bg-[#142640]"
            )}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Đồng bộ Telegram
          </button>
        </div>
      </div>
      <p role="status" className={cn("text-xs", MUTED, message && "mt-3")}>
        {message}
      </p>
    </section>
  );
}
