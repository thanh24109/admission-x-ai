import React from "react";
import {
  SEVERITY_LABELS,
  STATUS_LABELS,
  type CaseSeverity,
  type CaseStatus,
} from "@/lib/communityCases";
import { cn } from "@/lib/utils";

const BADGE = "shrink-0 whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold";

const SEVERITY_TONES: Record<CaseSeverity, string> = {
  critical: "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400",
  high: "bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-400",
  medium: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400",
};

const STATUS_TONES: Record<CaseStatus, string> = {
  open: "bg-blue-50 text-[#0757D1] dark:bg-blue-950/60 dark:text-[#5AA9FF]",
  watching: "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
  resolved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400",
  dismissed: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export function SeverityBadge({ severity }: { severity: CaseSeverity }) {
  return <span className={cn(BADGE, SEVERITY_TONES[severity])}>{SEVERITY_LABELS[severity]}</span>;
}

export function StatusBadge({ status }: { status: CaseStatus }) {
  return <span className={cn(BADGE, STATUS_TONES[status])}>{STATUS_LABELS[status]}</span>;
}
