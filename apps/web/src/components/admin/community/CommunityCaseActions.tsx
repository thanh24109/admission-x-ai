"use client";

import React, { useState } from "react";
import { Ban, Clock, LogOut, MessageCircle, Trash2 } from "lucide-react";
import {
  actionProblem,
  CASE_ACTIONS,
  MUTE_DURATIONS,
  PLATFORM_LABELS,
  type CaseActionId,
  type CaseActionInput,
  type CommunityCase,
} from "@/lib/communityCases";
import { cn } from "@/lib/utils";
import { MUTED, SELECT } from "./communityStyles";

const ICONS: Record<CaseActionId, React.ElementType> = {
  direct_message: MessageCircle,
  delete_message: Trash2,
  mute: Clock,
  kick: LogOut,
  ban: Ban,
};

const LABEL = "mb-1.5 block text-xs font-semibold text-[#07164F] dark:text-[#F1F6FF]";

interface Props {
  item: CommunityCase;
  onRun: (input: CaseActionInput) => void;
}

export function CommunityCaseActions({ item, onRun }: Props) {
  const [action, setAction] = useState<CaseActionId>("direct_message");
  const [messageId, setMessageId] = useState(item.messages[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [duration, setDuration] = useState(MUTE_DURATIONS[1]);
  const [confirmed, setConfirmed] = useState(false);
  const [done, setDone] = useState("");

  const input: CaseActionInput = { action, messageId, note, duration, confirmed };
  const problem = actionProblem(item, input);
  const { label, description } = CASE_ACTIONS[action];
  const severe = action === "kick" || action === "ban";

  const choose = (next: CaseActionId) => {
    setAction(next);
    setNote("");
    setConfirmed(false);
    setDone("");
  };

  const run = () => {
    onRun(input);
    setNote("");
    setConfirmed(false);
    setDone(
      `Đã ghi “${label}” vào nhật ký. Đây là bản mẫu nên chưa gửi gì tới ${PLATFORM_LABELS[item.platform]}.`
    );
  };

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Hành động" className="flex flex-wrap gap-2">
        {(Object.keys(CASE_ACTIONS) as CaseActionId[]).map((id) => {
          const Icon = ICONS[id];
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === action}
              onClick={() => choose(id)}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]",
                id === action
                  ? "border-[#0866F5] bg-blue-50 text-[#0757D1] dark:bg-blue-950/60 dark:text-[#5AA9FF]"
                  : "border-[#E3ECF8] text-[#07164F] hover:bg-[#F0F5FD] dark:border-[#253B5B] dark:text-[#F1F6FF] dark:hover:bg-[#142640]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {CASE_ACTIONS[id].label}
            </button>
          );
        })}
      </div>
      <p className={cn("text-xs", MUTED)}>{description}</p>

      <div>
        <label htmlFor="case-message" className={LABEL}>
          Áp dụng cho tin nhắn
        </label>
        <select
          id="case-message"
          className={cn(SELECT, "w-full")}
          value={messageId}
          onChange={(event) => setMessageId(event.target.value)}
        >
          {item.messages.map((message) => (
            <option key={message.id} value={message.id}>
              {message.id} · {message.text}
              {message.deleted ? " (đã xóa)" : ""}
            </option>
          ))}
        </select>
      </div>

      {action === "mute" && (
        <div>
          <label htmlFor="case-duration" className={LABEL}>
            Thời gian khóa
          </label>
          <select
            id="case-duration"
            className={cn(SELECT, "w-full")}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          >
            {MUTE_DURATIONS.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="case-note" className={LABEL}>
          {action === "direct_message" ? "Nội dung gửi cho thành viên" : "Lý do (không bắt buộc)"}
        </label>
        <textarea
          id="case-note"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={
            action === "direct_message"
              ? "Ví dụ: Tin nhắn của bạn vi phạm nội quy mục 3. Vui lòng điều chỉnh."
              : "Lưu trong nhật ký xử lý"
          }
          className="w-full resize-y rounded-lg border border-[#E3ECF8] bg-white px-3 py-2 text-sm text-[#07164F] outline-none placeholder:text-[#667DAA] focus-visible:ring-2 focus-visible:ring-[#0866F5] dark:border-[#253B5B] dark:bg-[#0B1930] dark:text-[#F1F6FF] dark:placeholder:text-[#9CB1D3]"
        />
      </div>

      <label className="flex items-start gap-2 text-xs text-[#07164F] dark:text-[#F1F6FF]">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#0866F5]"
        />
        <span>
          Tôi đã xem lại case và xác nhận <strong>{label.toLowerCase()}</strong> với{" "}
          <strong>{item.member}</strong> trên {PLATFORM_LABELS[item.platform]}.
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={problem !== null}
          onClick={run}
          className={cn(
            "h-9 rounded-lg px-4 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            severe ? "bg-rose-600 hover:bg-rose-700" : "bg-[#0866F5] hover:bg-[#0757D1]"
          )}
        >
          Thực hiện: {label}
        </button>
        <p role="status" className={cn("min-w-0 flex-1 text-xs", MUTED)}>
          {done && !note && !confirmed ? done : problem}
        </p>
      </div>
    </div>
  );
}
