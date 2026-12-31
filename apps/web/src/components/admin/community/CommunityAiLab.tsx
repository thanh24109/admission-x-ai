"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  Hourglass,
  Inbox,
  Send,
  Trash2,
} from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/communityCases";
import {
  analyzeMessage,
  DECISION_LABELS,
  type ModerationDecision,
  type ModerationResult,
} from "@/lib/moderationRules";
import { cn } from "@/lib/utils";
import { SeverityBadge } from "./CommunityCaseBadges";
import { CARD, CARD_TITLE, MUTED, SELECT } from "./communityStyles";

const MAX_LENGTH = 5000;
const CHANNELS = ["chung", "hỏi-đáp", "học-tập", "mua-bán"];
const EXAMPLES = [
  "Tan học tao chặn đường, cho mày biết tay",
  "Việc nhẹ lương cao, 500k/ngày, nhắn em ngay",
  "Cho em hỏi lịch thi cuối kỳ xem ở đâu ạ?",
];

const TEXT = "text-[#07164F] dark:text-white";
const TILE = "rounded-xl bg-[#F4F9FF] p-3.5 dark:bg-[#0B1930]";
const BUTTON =
  "inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] disabled:cursor-not-allowed disabled:opacity-50";

const DECISION_VIEW: Record<ModerationDecision, { icon: React.ElementType; tone: string }> = {
  allow: { icon: CheckCircle2, tone: "text-emerald-700 dark:text-emerald-400" },
  review: { icon: Hourglass, tone: "text-rose-700 dark:text-rose-400" },
  warn: { icon: AlertTriangle, tone: "text-amber-700 dark:text-amber-400" },
  hide: { icon: EyeOff, tone: "text-rose-700 dark:text-rose-400" },
};

interface Analysis {
  message: string;
  channel: string;
  result: ModerationResult;
}

export function CommunityAiLab() {
  const [message, setMessage] = useState("");
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);

  const ready = message.trim().length > 0;
  const outdated =
    analysis !== null && (analysis.message !== message || analysis.channel !== channel);

  const analyze = () => {
    if (ready) setAnalysis({ message, channel, result: analyzeMessage(message) });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className={cn("text-2xl font-bold tracking-tight", TEXT)}>Thử nghiệm AI</h1>
          <p className={cn("mt-1 text-sm", MUTED)}>
            Nhập một tin nhắn để xem hệ thống đánh giá rủi ro và quyết định ra sao.
          </p>
        </div>
        <span className="shrink-0 self-start whitespace-nowrap rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 sm:self-center">
          Bản mẫu, chưa dùng AI
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <form
          className={CARD}
          onSubmit={(event) => {
            event.preventDefault();
            analyze();
          }}
        >
          <label htmlFor="lab-message" className={CARD_TITLE}>
            Mẫu thử nghiệm
          </label>
          <textarea
            id="lab-message"
            rows={7}
            maxLength={MAX_LENGTH}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                analyze();
              }
            }}
            placeholder="Nhập nội dung tin nhắn hoặc đoạn chat cần kiểm thử..."
            className="mt-3 w-full resize-y rounded-xl border border-[#E3ECF8] bg-white px-4 py-3 text-sm leading-relaxed text-[#07164F] outline-none placeholder:text-[#667DAA] focus-visible:border-[#0866F5] focus-visible:ring-2 focus-visible:ring-[#0866F5]/40 dark:border-[#253B5B] dark:bg-[#0B1930] dark:text-[#F1F6FF] dark:placeholder:text-[#9CB1D3]"
          />
          <div className={cn("mt-2 flex items-center justify-between gap-3 text-xs", MUTED)}>
            <label className="flex items-center gap-2">
              Kênh
              <select
                className={SELECT}
                value={channel}
                onChange={(event) => setChannel(event.target.value)}
              >
                {CHANNELS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <span>
              {message.length.toLocaleString("vi-VN")} / {MAX_LENGTH.toLocaleString("vi-VN")}
            </span>
          </div>

          <div className="mt-5">
            <p className={cn("text-xs", MUTED)}>Thử nhanh</p>
            <div className="mt-2 flex flex-col items-start gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setMessage(example)}
                  className="rounded-lg border border-[#E3ECF8] px-3 py-1.5 text-left text-xs text-[#07164F] transition-colors hover:border-[#0866F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5] dark:border-[#253B5B] dark:text-[#F1F6FF]"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-2 border-t border-[#F0F5FD] pt-4 dark:border-[#1E3252]">
            <button
              type="button"
              disabled={!message && !analysis}
              onClick={() => {
                setMessage("");
                setAnalysis(null);
              }}
              className={cn(
                BUTTON,
                "border border-[#E3ECF8] text-[#07164F] hover:bg-[#F0F5FD] dark:border-[#253B5B] dark:text-[#F1F6FF] dark:hover:bg-[#142640]"
              )}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa
            </button>
            <button
              type="submit"
              disabled={!ready}
              className={cn(BUTTON, "bg-[#0866F5] text-white hover:bg-[#0757D1]")}
            >
              <Send className="h-3.5 w-3.5" />
              Bắt đầu phân tích
            </button>
          </div>
        </form>

        <section className={CARD} aria-live="polite">
          <h2 className={CARD_TITLE}>Kết quả</h2>
          {analysis ? (
            <ResultView analysis={analysis} outdated={outdated} />
          ) : (
            <div className="flex flex-col items-center px-6 py-20 text-center">
              <Inbox className={cn("h-7 w-7", MUTED)} />
              <p className={cn("mt-3 text-sm", MUTED)}>
                Nhập tin nhắn rồi bấm “Bắt đầu phân tích” để xem kết quả.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ResultView({ analysis, outdated }: { analysis: Analysis; outdated: boolean }) {
  const { result, channel } = analysis;
  const { icon: Icon, tone } = DECISION_VIEW[result.decision];
  const { label, note } = DECISION_LABELS[result.decision];

  return (
    <div className="mt-3 space-y-5">
      {outdated && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
          Bạn đã sửa mẫu thử. Kết quả dưới đây là của lần phân tích trước.
        </p>
      )}

      <div className="flex items-start justify-between gap-4 border-b border-[#E3ECF8] pb-4 dark:border-[#253B5B]">
        <div>
          <p className={cn("flex items-center gap-2 text-lg font-bold", tone)}>
            <Icon className="h-5 w-5 shrink-0" />
            {label}
          </p>
          <p className={cn("mt-1 text-xs", MUTED)}>{note}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className={cn("text-xl font-bold leading-none", TEXT)}>{result.risk}%</p>
          <p className={cn("mt-1.5 text-xs", MUTED)}>Mức rủi ro</p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3">
        {[
          ["Phân loại", result.category ? CATEGORY_LABELS[result.category] : "Bình thường"],
          ["Mức độ", result.severity ? <SeverityBadge severity={result.severity} /> : "Không có"],
          ["Quy tắc", result.ruleId ?? "Không khớp"],
          ["Kênh", channel],
        ].map(([name, value]) => (
          <div key={name as string} className={TILE}>
            <dt className={cn("text-xs", MUTED)}>{name}</dt>
            <dd className={cn("mt-1.5 break-words text-sm font-bold", TEXT)}>{value}</dd>
          </div>
        ))}
      </dl>

      <div>
        <h3 className={cn("text-sm font-bold", TEXT)}>Diễn giải</h3>
        <p className={cn("mt-1.5 text-sm", TEXT)}>{result.reason}</p>
        {result.evidence.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {result.evidence.map((phrase) => (
              <li key={phrase} className={cn("rounded-md bg-[#F4F9FF] px-2.5 py-1 text-xs dark:bg-[#0B1930]", TEXT)}>
                “{phrase}”
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className={cn("text-sm font-bold", TEXT)}>Quy trình xử lý</h3>
        <ol className="mt-2.5 space-y-2.5">
          {result.steps.map((step, index) => (
            <li key={step.name} className="flex items-center gap-3 text-xs">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0866F5] text-[11px] font-bold text-white">
                {index + 1}
              </span>
              <span className={cn("font-semibold", TEXT)}>{step.name}</span>
              <span className={cn("ml-auto text-right", MUTED)}>{step.result}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
