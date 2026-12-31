"use client";

import React, { useState } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  applyAction,
  assignCase,
  CATEGORY_LABELS,
  changeStatus,
  PLATFORM_LABELS,
  STATUS_LABELS,
  timeAgo,
  type CaseStatus,
  type CommunityCase,
} from "@/lib/communityCases";
import { cn } from "@/lib/utils";
import { CommunityCaseActions } from "./CommunityCaseActions";
import { SeverityBadge, StatusBadge } from "./CommunityCaseBadges";
import { MUTED, SELECT } from "./communityStyles";

const TEXT = "text-[#07164F] dark:text-white";
const BOX = "rounded-xl border border-[#E3ECF8] dark:border-[#253B5B]";
const LINK =
  "rounded text-xs font-semibold text-[#0866F5] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] dark:text-[#5AA9FF]";

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <details className={cn(BOX, "group")}>
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] [&::-webkit-details-marker]:hidden">
        <ChevronRight className={cn("h-4 w-4 transition-transform group-open:rotate-90", MUTED)} />
        <span className={TEXT}>{title}</span>
        {count !== undefined && (
          <span className={cn("text-xs font-semibold", MUTED)}>{count}</span>
        )}
        <span className={cn("ml-auto text-xs font-medium", MUTED)}>
          <span className="group-open:hidden">Xem chi tiết</span>
          <span className="hidden group-open:inline">Thu gọn</span>
        </span>
      </summary>
      <div className="border-t border-[#E3ECF8] p-4 dark:border-[#253B5B]">{children}</div>
    </details>
  );
}

interface Props {
  item: CommunityCase | null;
  actor: string;
  onChange: (next: CommunityCase) => void;
  onClose: () => void;
}

export function CommunityCaseDialog({ item, actor, onChange, onClose }: Props) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90vh] max-w-2xl flex-col gap-0 overflow-hidden border-[#E3ECF8] bg-white p-0 dark:border-[#253B5B] dark:bg-[#0B1930]">
        {item && <CaseBody key={item.id} item={item} actor={actor} onChange={onChange} />}
      </DialogContent>
    </Dialog>
  );
}

function CaseBody({
  item,
  actor,
  onChange,
}: {
  item: CommunityCase;
  actor: string;
  onChange: (next: CommunityCase) => void;
}) {
  const [linkNote, setLinkNote] = useState(false);
  const platform = PLATFORM_LABELS[item.platform];
  const original = item.messages[0];

  return (
    <>
      <div className="border-b border-[#E3ECF8] py-5 pl-6 pr-14 dark:border-[#253B5B]">
        <DialogTitle className={cn("text-base leading-snug", TEXT)}>
          {CATEGORY_LABELS[item.category]} · {item.member}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Chi tiết case và các hành động xử lý.
        </DialogDescription>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <SeverityBadge severity={item.severity} />
          <StatusBadge status={item.status} />
        </div>
      </div>

      <div className="space-y-4 overflow-y-auto px-6 py-5">
        <div className="rounded-xl bg-rose-50 p-4 dark:bg-rose-950/30">
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
            Vì sao case này được mở
          </p>
          <p className={cn("mt-1.5 text-sm leading-relaxed", TEXT)}>{item.reason}</p>
        </div>

        <dl className={cn(BOX, "grid grid-cols-2 gap-4 p-4 sm:grid-cols-4")}>
          {[
            ["Nền tảng", platform],
            ["Mức rủi ro", `${item.risk}%`],
            ["Số tin nhắn", item.messages.length],
            ["Cập nhật", timeAgo(item.minutesAgo)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className={cn("text-xs", MUTED)}>{label}</dt>
              <dd className={cn("mt-1 text-sm font-bold", TEXT)}>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="rounded-xl bg-[#F4F9FF] p-4 dark:bg-[#101F38]">
          <p className={cn("text-xs font-semibold", MUTED)}>Tin nhắn gốc</p>
          <p className={cn("mt-1.5 text-sm", TEXT, original.deleted && "line-through opacity-60")}>
            {original.text}
          </p>
          <div className={cn("mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", MUTED)}>
            <span>
              {original.id} · {timeAgo(original.minutesAgo)}
              {original.deleted && " · đã xóa"}
            </span>
            <button
              type="button"
              className={cn(LINK, "inline-flex items-center gap-1")}
              onClick={() => setLinkNote(true)}
            >
              Mở tin gốc trên {platform}
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
          {linkNote && (
            <p role="status" className={cn("mt-2 text-xs", MUTED)}>
              Đây là case mẫu nên chưa có tin gốc trên {platform}.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="case-status"
              className={cn("mb-1.5 block text-xs font-semibold", TEXT)}
            >
              Đổi trạng thái
            </label>
            <select
              id="case-status"
              className={cn(SELECT, "w-full")}
              value={item.status}
              onChange={(event) =>
                onChange(changeStatus(item, event.target.value as CaseStatus, actor))
              }
            >
              {(Object.keys(STATUS_LABELS) as CaseStatus[]).map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <p className={cn("mb-1.5 text-xs font-semibold", TEXT)}>Phụ trách</p>
            <div className="flex h-9 items-center gap-3 text-sm">
              <span className={item.assignee ? TEXT : MUTED}>{item.assignee ?? "Chưa gán"}</span>
              {!item.assignee && (
                <button
                  type="button"
                  className={LINK}
                  onClick={() => onChange(assignCase(item, actor))}
                >
                  Nhận xử lý
                </button>
              )}
            </div>
          </div>
        </div>

        <Section title="Xử lý thủ công người vi phạm">
          <CommunityCaseActions
            item={item}
            onRun={(input) => onChange(applyAction(item, input, actor))}
          />
        </Section>

        <Section title="Tất cả tin nhắn trong case" count={item.messages.length}>
          <ul className="space-y-3">
            {item.messages.map((message) => (
              <li key={message.id}>
                <p className={cn("text-sm", TEXT, message.deleted && "line-through opacity-60")}>
                  {message.text}
                </p>
                <p className={cn("mt-0.5 text-xs", MUTED)}>
                  {message.id} · {timeAgo(message.minutesAgo)}
                  {message.deleted && " · đã xóa"}
                </p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Nhật ký xử lý" count={item.log.length}>
          <ol className="space-y-3">
            {item.log.map((entry, index) => (
              <li key={item.log.length - index}>
                <p className={cn("break-words text-sm", TEXT)}>{entry.text}</p>
                <p className={cn("mt-0.5 text-xs", MUTED)}>
                  {entry.actor} · {timeAgo(entry.minutesAgo)}
                </p>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </>
  );
}
