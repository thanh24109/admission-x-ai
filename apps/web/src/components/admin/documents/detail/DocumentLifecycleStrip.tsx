import React from "react";
import { Check, X } from "lucide-react";
import { LifecycleStep } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";

const CURRENT_TONE: Record<NonNullable<LifecycleStep["tone"]>, string> = {
  success: "bg-emerald-600",
  info: "bg-blue-600",
  warning: "bg-amber-600",
};

interface DocumentLifecycleStripProps {
  steps: LifecycleStep[];
}

/** Uploaded → approved → processed → indexed, with the current step as a filled pill. */
export function DocumentLifecycleStrip({ steps }: DocumentLifecycleStripProps) {
  return (
    <ol
      aria-label="Vòng đời tài liệu"
      className="flex flex-wrap items-center gap-2 px-3.5 py-3 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-slate-50 dark:bg-[#071328]/60 text-xs"
    >
      {steps.map((step, index) => {
        const previousDone = index > 0 && steps[index - 1].state === "done";
        return (
          <React.Fragment key={step.label}>
            {index > 0 && (
              <li
                aria-hidden="true"
                className={cn(
                  "flex-1 min-w-4 max-w-14 h-px",
                  previousDone
                    ? "bg-emerald-200 dark:bg-emerald-900"
                    : "border-t border-dashed border-slate-300 dark:border-slate-700"
                )}
              />
            )}
            <li
              aria-current={step.state === "current" ? "step" : undefined}
              className={cn(
                "flex items-center gap-1.5 font-semibold",
                step.state === "done" && "text-emerald-600 dark:text-emerald-400",
                step.state === "current" && cn("px-2.5 py-0.5 rounded-full text-white", CURRENT_TONE[step.tone ?? "success"]),
                step.state === "failed" && "px-2.5 py-0.5 rounded-full bg-rose-600 text-white",
                step.state === "upcoming" && "font-normal text-[#64748B] dark:text-[#94A3B8]"
              )}
            >
              {step.state === "done" && <Check className="w-3.5 h-3.5" strokeWidth={2.6} />}
              {step.state === "failed" && <X className="w-3.5 h-3.5" strokeWidth={2.6} />}
              {step.label}
              {step.detail && step.state === "done" && (
                <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">{step.detail}</span>
              )}
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}
