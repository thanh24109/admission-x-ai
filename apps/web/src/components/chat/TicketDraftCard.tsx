"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, LifeBuoy, Lock } from "lucide-react";
import type { TicketDraft, TicketDraftOption } from "@/types/chat";
import { TICKET_DRAFT_HREF, saveTicketDraft, toFormDraft } from "@/lib/ticketDraft";

const HEADINGS: Record<TicketDraft["reason"], string> = {
  request: "Việc này cần cán bộ xử lý?",
  personal: "Cán bộ có thể kiểm tra trường hợp của bạn",
  no_answer: "Gửi câu hỏi này cho cán bộ",
};

/** The support request drafted by the chatbot: opens the filled-in form, never sends by itself. */
export function TicketDraftCard({
  draft,
  conversationId,
}: {
  draft: TicketDraft;
  conversationId?: string | null;
}) {
  const router = useRouter();

  const open = (option: TicketDraftOption) => {
    saveTicketDraft(toFormDraft(draft, option, conversationId));
    router.push(TICKET_DRAFT_HREF);
  };

  return (
    <section
      aria-label="Gửi yêu cầu hỗ trợ"
      className="mt-4 rounded-xl border border-[#D5E4F8] bg-[#F8FAFD] p-3.5 dark:border-[#1E365E] dark:bg-[#12223C]"
    >
      {draft.note && (
        <p className="mb-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[13px] leading-6 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
          <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
          <span>{draft.note}</span>
        </p>
      )}
      <p className="flex items-center gap-2 text-sm font-semibold text-[#07164F] dark:text-white">
        <LifeBuoy className="h-4 w-4 shrink-0 text-[#0866F5]" aria-hidden />
        {HEADINGS[draft.reason]}
      </p>
      <p className="mt-1 text-xs leading-5 text-[#64748B] dark:text-[#94A3B8]">
        {draft.question ?? "Mình đã soạn sẵn yêu cầu, bạn xem lại và tự bấm gửi."}
      </p>
      <div className="mt-3 space-y-2">
        {draft.options.map((option) => (
          <button
            key={option.requestType}
            type="button"
            onClick={() => open(option)}
            className="flex w-full items-center gap-3 rounded-lg border border-[#E3ECF8] bg-white p-2.5 text-left transition-colors hover:border-[#0866F5]/50 hover:bg-[#F3F8FF] dark:border-[#1E3250] dark:bg-transparent dark:hover:bg-[#122A4E]"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold leading-snug text-slate-800 dark:text-slate-100">
                {option.label}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {option.confidential && <Lock className="h-3 w-3" aria-label="Bảo mật" />}
                {option.unitName}
                {option.missingFields.length > 0 && ` · cần điền thêm: ${option.missingFields.join(", ")}`}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0866F5] dark:text-[#3B82F6]">
              Xem và gửi
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
