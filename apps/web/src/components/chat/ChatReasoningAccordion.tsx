"use client";

import React, { useState } from "react";
import {
  Brain,
  ChevronDown,
  Clock,
  CheckCircle2,
  Search,
  BookOpen,
  ShieldCheck,
  Zap,
  Sparkles,
  ChevronRight,
  Terminal,
} from "lucide-react";
import type { ReasoningTrace, ReasoningStep } from "@/types/chat";

interface ChatReasoningAccordionProps {
  reasoning: ReasoningTrace;
  /**
   * If not provided, defaults to true for multi_step_retrieval (Option B),
   * and false for single-step / FAQ questions.
   */
  defaultExpanded?: boolean;
}

export function ChatReasoningAccordion({
  reasoning,
  defaultExpanded,
}: ChatReasoningAccordionProps) {
  // Option B: Auto-expand for multi-step reasoning, collapse for simple/FAQ
  const isMultiStep =
    reasoning.routeDecision === "multi_step_retrieval" ||
    reasoning.steps.length > 2;

  const [isOpen, setIsOpen] = useState<boolean>(
    defaultExpanded !== undefined ? defaultExpanded : isMultiStep
  );

  const steps = reasoning.steps || [];
  if (steps.length === 0) return null;

  const latencySec = reasoning.latencyMs
    ? (reasoning.latencyMs / 1000).toFixed(1)
    : null;

  const getStepIcon = (step: ReasoningStep) => {
    const id = step.id.toLowerCase();
    if (id.includes("route")) {
      return <Brain className="w-3.5 h-3.5 text-[#0866F5] dark:text-[#3B82F6]" />;
    }
    if (id.includes("search")) {
      return <Search className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />;
    }
    if (id.includes("read") || id.includes("section")) {
      return <BookOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />;
    }
    if (id.includes("logic")) {
      return <Terminal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
    }
    if (id.includes("verify") || id.includes("handover") || id.includes("guard")) {
      return <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />;
    }
    return <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />;
  };

  return (
    <div className="w-full rounded-xl border border-[#D5E4FA] dark:border-[#1E3A66] bg-[#F8FAFD] dark:bg-[#0C1A30] shadow-2xs overflow-hidden transition-all duration-200 mb-3 group/reasoning">
      {/* Header bar (clickable) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between px-3.5 py-2.5 sm:px-4 sm:py-2.5 text-left hover:bg-[#EEF5FD] dark:hover:bg-[#122442] transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#0866F5]/50"
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-wrap">
          {/* Brain / Sparkles icon */}
          <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-[#EBF3FE] dark:bg-[#172E54] text-[#0866F5] dark:text-[#3B82F6] shrink-0">
            {isMultiStep ? (
              <Brain className="w-3.5 h-3.5 animate-pulse" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
          </div>

          <span className="text-xs font-bold text-[#07164F] dark:text-white truncate">
            Quá trình suy luận của Ebot
          </span>

          {/* Model / Router Badge */}
          {reasoning.routeReason && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EBF3FE] dark:bg-[#152E54] text-[#0866F5] dark:text-[#3B82F6] border border-[#D5E4FA]/60 dark:border-[#1E3A66]">
              <Sparkles className="w-2.5 h-2.5" />
              {reasoning.routeReason}
            </span>
          )}

          {/* Latency Pill */}
          {latencySec && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]">
              <Clock className="w-2.5 h-2.5" />
              {latencySec}s
            </span>
          )}
        </div>

        {/* Right Toggle Button */}
        <div className="flex items-center gap-1.5 shrink-0 ml-2 text-[#64748B] dark:text-[#94A3B8] text-xs font-medium">
          <span className="hidden sm:inline">
            {isOpen ? "Thu gọn" : `Xem chi tiết (${steps.length} bước)`}
          </span>
          <ChevronDown
            className={`w-4 h-4 transform transition-transform duration-200 ${
              isOpen ? "rotate-180 text-[#0866F5]" : ""
            }`}
          />
        </div>
      </button>

      {/* Expanded Timeline: Rich deep agent internal steps & tool actions */}
      {isOpen && (
        <div className="px-3.5 sm:px-4 py-3 border-t border-[#E3ECF8] dark:border-[#1E3250] bg-white/70 dark:bg-[#0A162B]/80 max-h-72 sm:max-h-80 overflow-y-auto space-y-4 text-xs text-[#2C3E5D] dark:text-slate-200 animate-in fade-in-50 duration-150">
          <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-[#0866F5]/40 before:via-[#0866F5]/20 before:to-transparent">
            {steps.map((step, idx) => (
              <div key={step.id || idx} className="relative group/step">
                {/* Node icon circle */}
                <div className="absolute -left-6 top-0.5 flex items-center justify-center w-5 h-5 rounded-full bg-white dark:bg-[#0A1730] border border-[#D5E4FA] dark:border-[#1E3A66] shadow-2xs">
                  {getStepIcon(step)}
                </div>

                {/* Step Content */}
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-[#07164F] dark:text-white leading-snug">
                      {step.label}
                    </span>
                    {step.durationMs !== undefined && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono shrink-0">
                        {step.durationMs}ms
                      </span>
                    )}
                  </div>

                  {step.detail && (
                    <p className="mt-1 text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                      {step.detail}
                    </p>
                  )}

                  {/* Sub-steps / Tool Call Details rendered in structured blocks */}
                  {step.subSteps && step.subSteps.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {step.subSteps.map((sub, sIdx) => (
                        <div
                          key={sIdx}
                          className="flex items-start gap-2 p-2 rounded-lg bg-[#F8FAFD] dark:bg-[#0E1E38] border border-[#E2EAF4] dark:border-slate-800/80 text-[11px] text-[#334155] dark:text-slate-300"
                        >
                          <ChevronRight className="w-3.5 h-3.5 text-[#0866F5] dark:text-[#3B82F6] shrink-0 mt-0.5" />
                          <div className="flex-1 font-mono text-[10.5px] leading-relaxed break-words">
                            {sub}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
