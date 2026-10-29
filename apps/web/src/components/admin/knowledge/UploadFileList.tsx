"use client";

import React from "react";
import { AlertCircle, AlertTriangle, X } from "lucide-react";
import { UploadQueueItem } from "@/types/knowledgeDocument";
import { formatFileSize } from "@/data/knowledgeDocumentsMock";
import { cn } from "@/lib/utils";
import { FileTypeLabelTile } from "./FileTypeTile";

interface UploadFileListProps {
  queue: UploadQueueItem[];
  selectedId: string | null;
  /** Ids of valid items whose title is missing after a submit attempt. */
  missingTitleIds: string[];
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
}

const INVALID_REASON_TONE: Record<Exclude<UploadQueueItem["status"], "valid">, string> = {
  duplicate: "border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30",
  oversized: "border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30",
  unsupported: "border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/30",
};

function MetadataChip({
  item,
  isSelected,
  titleMissing,
}: {
  item: UploadQueueItem;
  isSelected: boolean;
  titleMissing: boolean;
}) {
  const base = "self-start px-2 py-0.5 rounded-full border text-[11px] font-semibold";
  if (item.uploadError) {
    return (
      <span className={cn(base, "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/40")}>
        Bị từ chối
      </span>
    );
  }
  if (isSelected) {
    return (
      <span className={cn(base, "bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-blue-300 border-blue-200 dark:border-blue-800/40")}>
        Đang chỉnh metadata
      </span>
    );
  }
  if (titleMissing || !item.title.trim()) {
    return (
      <span className={cn(base, "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40")}>
        Thiếu tiêu đề
      </span>
    );
  }
  return (
    <span className={cn(base, "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40")}>
      Metadata đủ
    </span>
  );
}

/** Left pane of the upload dialog: one card per chosen file. */
export function UploadFileList({
  queue,
  selectedId,
  missingTitleIds,
  onSelect,
  onRemove,
  disabled = false,
}: UploadFileListProps) {
  const validCount = queue.filter((item) => item.status === "valid").length;

  return (
    <div className="space-y-2.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
        {queue.length} tệp · {validCount} sẵn sàng
      </p>

      <ul className="space-y-2.5">
        {queue.map((item) => {
          const removeButton = (
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              disabled={disabled}
              aria-label={`Bỏ tệp ${item.name}`}
              className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          );

          if (item.status !== "valid") {
            return (
              <li
                key={item.id}
                className={cn("flex items-start gap-2.5 p-3 rounded-xl border", INVALID_REASON_TONE[item.status])}
              >
                <FileTypeLabelTile type={item.fileType === "unsupported" ? null : item.fileType} />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-semibold text-[#07164F] dark:text-white truncate" title={item.name}>
                    {item.name}
                  </p>
                  <p
                    className={cn(
                      "flex items-start gap-1 text-[11px] font-medium",
                      item.status === "duplicate"
                        ? "text-amber-700 dark:text-amber-400"
                        : "text-rose-600 dark:text-rose-400"
                    )}
                  >
                    {item.status === "duplicate" ? (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" />
                    )}
                    <span>{item.errorMessage}</span>
                  </p>
                </div>
                {removeButton}
              </li>
            );
          }

          const isSelected = item.id === selectedId;
          return (
            <li key={item.id} className="relative">
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                aria-pressed={isSelected}
                className={cn(
                  "w-full flex items-start gap-2.5 p-3 pr-10 rounded-xl border bg-white dark:bg-[#0A1730] text-left transition-colors cursor-pointer",
                  isSelected
                    ? "border-[#0866F5] ring-1 ring-[#0866F5]"
                    : item.uploadError
                    ? "border-rose-200 dark:border-rose-900/50 hover:border-rose-300"
                    : "border-[#E3ECF8] dark:border-[#1E3250] hover:border-blue-200 dark:hover:border-blue-900"
                )}
              >
                <FileTypeLabelTile type={item.fileType === "unsupported" ? null : item.fileType} />
                <span className="min-w-0 flex-1 flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#07164F] dark:text-white truncate" title={item.name}>
                    {item.name}
                  </span>
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {formatFileSize(item.sizeBytes)} · {item.details?.fileNote ?? item.fileType.toUpperCase()}
                  </span>
                  <MetadataChip
                    item={item}
                    isSelected={isSelected}
                    titleMissing={missingTitleIds.includes(item.id)}
                  />
                </span>
              </button>
              <span className="absolute top-2 right-2">{removeButton}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
