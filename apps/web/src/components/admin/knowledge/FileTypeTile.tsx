import React from "react";
import { FileText } from "lucide-react";
import { KnowledgeDocumentFileType } from "@/types/knowledgeDocument";
import { cn } from "@/lib/utils";

/** Tinted colours per file type, shared by every document list and header. */
const FILE_TYPE_TONES: Record<KnowledgeDocumentFileType, string> = {
  pdf: "bg-rose-50 dark:bg-rose-950/40 border-rose-100 dark:border-rose-900/40 text-rose-600 dark:text-rose-400",
  doc: "bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/40 text-blue-600 dark:text-blue-400",
  docx: "bg-blue-50 dark:bg-blue-950/40 border-blue-100 dark:border-blue-900/40 text-blue-600 dark:text-blue-400",
  xlsx: "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-100 dark:border-emerald-900/40 text-emerald-600 dark:text-emerald-400",
  pptx: "bg-orange-50 dark:bg-orange-950/40 border-orange-100 dark:border-orange-900/40 text-orange-600 dark:text-orange-400",
  jpg: "bg-violet-50 dark:bg-violet-950/40 border-violet-100 dark:border-violet-900/40 text-violet-600 dark:text-violet-400",
  png: "bg-violet-50 dark:bg-violet-950/40 border-violet-100 dark:border-violet-900/40 text-violet-600 dark:text-violet-400",
};

const UNKNOWN_TONE =
  "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400";

function toneOf(type: KnowledgeDocumentFileType | null): string {
  return type ? FILE_TYPE_TONES[type] : UNKNOWN_TONE;
}

interface FileTypeTileProps {
  type: KnowledgeDocumentFileType | null;
  className?: string;
}

/** 36px tile with the file extension (PDF, DOCX...), used in table rows and upload lists. */
export function FileTypeLabelTile({ type, className }: FileTypeTileProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "w-9 h-9 shrink-0 rounded-[10px] border flex items-center justify-center font-mono text-[10px] font-bold uppercase",
        toneOf(type),
        className
      )}
    >
      {type ?? "?"}
    </span>
  );
}

/** 48px tile with a document icon, used in the document detail header. */
export function FileTypeIconTile({ type, className }: FileTypeTileProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "w-12 h-12 shrink-0 rounded-2xl border shadow-xs flex items-center justify-center",
        toneOf(type),
        className
      )}
    >
      <FileText className="w-6 h-6" />
    </span>
  );
}
