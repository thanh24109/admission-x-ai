"use client";

import React from "react";
import { VALIDITY_LABELS, type LibraryValidity } from "@/lib/library";

const FILE_COLORS: Record<string, string> = {
  pdf: "bg-[#EF4444]",
  doc: "bg-[#0866F5]",
  docx: "bg-[#0866F5]",
  pptx: "bg-[#EA580C]",
  xlsx: "bg-[#16A34A]",
  jpg: "bg-[#7C3AED]",
  jpeg: "bg-[#7C3AED]",
  png: "bg-[#7C3AED]",
};

export function FileBadge({
  fileType,
  label,
  size = "md",
}: {
  fileType: string;
  label: string;
  size?: "sm" | "md" | "lg";
}) {
  const box =
    size === "lg"
      ? "w-11 h-12 rounded-xl text-xs"
      : size === "sm"
        ? "w-8 h-8 rounded-lg text-[9px]"
        : "w-9 h-9 rounded-lg text-[10px]";
  return (
    <div
      className={`flex items-center justify-center ${box} ${FILE_COLORS[fileType] ?? "bg-slate-500"} text-white font-bold tracking-wider uppercase shrink-0 shadow-2xs`}
    >
      {label}
    </div>
  );
}

const VALIDITY_TONE: Record<LibraryValidity, string> = {
  in_force:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/40",
  transitional:
    "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800/40",
  to_verify:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/40",
  superseded:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

export function ValidityBadge({ validity }: { validity: LibraryValidity }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${VALIDITY_TONE[validity]}`}
    >
      {VALIDITY_LABELS[validity]}
    </span>
  );
}
