"use client";

import React, { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { ChatCitation, ReasoningTrace } from "@/types/chat";
import { describeReasoning } from "@/lib/chatReasoning";

interface ChatReasoningAccordionProps {
  reasoning: ReasoningTrace;
  citations?: ChatCitation[];
  handover?: boolean;
  /** Show "trong N giây" only when the time came from the server. */
  showTime?: boolean;
  defaultExpanded?: boolean;
}

/**
 * ChatGPT-style thinking summary: one quiet line ("Đã suy nghĩ trong 1,8 giây")
 * that opens into a few plain-language steps. The engineering view of the same
 * turn stays in the "Luồng xử lý" panel.
 */
export function ChatReasoningAccordion({
  reasoning,
  citations,
  handover,
  showTime = true,
  defaultExpanded = false,
}: ChatReasoningAccordionProps) {
  const [isOpen, setIsOpen] = useState(defaultExpanded);
  const panelId = useId();
  const summary = describeReasoning(reasoning, { citations, handover, showTime });
  if (!summary) return null;

  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="group/think inline-flex items-center gap-1 rounded-md py-0.5 text-[13px] font-medium text-slate-500 transition-colors hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]/40 dark:text-slate-400 dark:hover:text-slate-100"
      >
        <span>{summary.headline}</span>
        <ChevronRight
          className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`}
          aria-hidden
        />
      </button>

      <div
        id={panelId}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <ol className="mt-2 ml-1.5 space-y-3 border-l-2 border-slate-200 py-1 pl-4 dark:border-slate-700/80">
            {summary.steps.map((step) => (
              <li key={step.id} className="relative">
                <span
                  className="absolute -left-[21px] top-[7px] h-2 w-2 rounded-full bg-slate-300 ring-4 ring-white dark:bg-slate-600 dark:ring-[#0A1730]"
                  aria-hidden
                />
                <p className="text-[13px] font-medium leading-5 text-slate-700 dark:text-slate-200">
                  {step.text}
                </p>
                {step.detail && (
                  <p className="mt-0.5 text-[13px] leading-5 text-slate-500 dark:text-slate-400">
                    {step.detail}
                  </p>
                )}
                {step.chips && step.chips.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {step.chips.map((chip) => (
                      <span
                        key={chip}
                        className="max-w-full truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        title={chip}
                      >
                        {chip}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
