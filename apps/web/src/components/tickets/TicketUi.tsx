"use client";

/** Pieces shared by the student and staff ticket screens. */

import React, { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Download,
  FileText,
  ImageIcon,
  Loader2,
  Lock,
  Paperclip,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/authContext";
import { ApiError } from "@/lib/apiClient";
import { createTicketService } from "@/services/ticketService";
import {
  KIND_LABELS,
  PRIORITY_LABELS,
  attachmentProblem,
  describeEvent,
  formatBytes,
  formatDateTime,
  slaText,
  statusLabel,
  statusTone,
  timeAgo,
  timelineEvents,
} from "@/lib/tickets";
import type {
  TicketAttachment,
  TicketCatalog,
  TicketDetail,
  TicketKind,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  TicketSummary,
  Tone,
  Viewer,
} from "@/lib/tickets";

export function useTicketService() {
  const { authFetch } = useAuth();
  return useMemo(() => createTicketService(authFetch), [authFetch]);
}

export function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

const TONES: Record<Tone, string> = {
  blue: "bg-[#EBF3FE] text-[#0866D9] border-[#CFE1FB] dark:bg-[#122A4E] dark:text-[#7DB3FF] dark:border-[#1E3F6E]",
  amber:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
  violet:
    "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/30",
  emerald:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30",
  slate:
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:border-slate-500/30",
  rose: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30",
};

export function Pill({
  tone,
  children,
  className,
}: {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap",
        TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, viewer }: { status: TicketStatus; viewer: Viewer }) {
  return <Pill tone={statusTone(status)}>{statusLabel(status, viewer)}</Pill>;
}

export function KindBadge({ kind }: { kind: TicketKind }) {
  return (
    <Pill tone={kind === "confidential" ? "rose" : kind === "incident" ? "amber" : "slate"}>
      {kind === "confidential" && <Lock className="w-3 h-3" />}
      {KIND_LABELS[kind]}
    </Pill>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  if (priority === "normal") return null;
  return <Pill tone={priority === "high" ? "rose" : "slate"}>Ưu tiên {PRIORITY_LABELS[priority].toLowerCase()}</Pill>;
}

export function SlaChip({ ticket }: { ticket: Pick<TicketSummary, "status" | "slaDueAt"> }) {
  const sla = slaText(ticket);
  if (!sla) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap",
        sla.overdue ? "text-rose-600 dark:text-rose-400" : "text-[#64748B] dark:text-[#94A3B8]"
      )}
      title={`Hạn xử lý: ${formatDateTime(ticket.slaDueAt)}`}
    >
      {sla.overdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
      {sla.text}
    </span>
  );
}

export function ErrorBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
      <span className="flex-1">{message}</span>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Đóng thông báo lỗi">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export const CARD =
  "bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-2xs";

export const INPUT =
  "w-full rounded-xl border border-[#D7E3F4] dark:border-[#1E3250] bg-white dark:bg-[#0B1B33] px-3 py-2 text-sm text-[#0B1D49] dark:text-white placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#0866D9]/30 focus:border-[#0866D9] disabled:opacity-60";

export const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#0866D9] hover:bg-[#0756B5] disabled:opacity-50 disabled:pointer-events-none transition-colors";

export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-[#0B1D49] dark:text-white border border-[#D7E3F4] dark:border-[#1E3250] bg-white dark:bg-[#0B1B33] hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] disabled:opacity-50 disabled:pointer-events-none transition-colors";

export function LoadingBlock({ label = "Đang tải…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#64748B]">
      <Loader2 className="w-4 h-4 animate-spin" />
      {label}
    </div>
  );
}

// --- Thread ---------------------------------------------------------------------------------

function authorName(message: TicketMessage, viewer: Viewer): string {
  if (message.authorRole === "system") return "Hệ thống";
  if (message.authorRole === "student") return viewer === "student" ? "Bạn" : message.author?.name ?? "Sinh viên";
  return message.author?.name ?? "Cán bộ";
}

/** The ticket's opening text followed by the messages, oldest first. */
export function TicketThread({ ticket, viewer }: { ticket: TicketDetail; viewer: Viewer }) {
  const opener: TicketMessage = {
    id: "opener",
    authorRole: "student",
    author: ticket.student,
    body: ticket.body,
    internal: false,
    createdAt: ticket.createdAt,
  };
  const messages = [opener, ...ticket.messages];
  return (
    <ol className="space-y-4">
      {messages.map((message) => {
        const own =
          (viewer === "student" && message.authorRole === "student") ||
          (viewer === "staff" && message.authorRole === "staff");
        return (
          <li key={message.id} className={cn("flex", own ? "justify-end" : "justify-start")}>
            <div className={cn("max-w-[85%] sm:max-w-[75%]", own && "items-end")}>
              <div
                className={cn(
                  "flex items-center gap-2 mb-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]",
                  own && "justify-end"
                )}
              >
                <span className="font-semibold text-[#0B1D49] dark:text-white">
                  {authorName(message, viewer)}
                </span>
                {message.internal && (
                  <Pill tone="amber">
                    <Lock className="w-3 h-3" />
                    Ghi chú nội bộ
                  </Pill>
                )}
                <time dateTime={message.createdAt} title={formatDateTime(message.createdAt)}>
                  {timeAgo(message.createdAt)}
                </time>
              </div>
              <div
                className={cn(
                  "rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words",
                  message.internal
                    ? "bg-amber-50 border border-dashed border-amber-300 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/40 dark:text-amber-100"
                    : own
                      ? "bg-[#0866D9] text-white rounded-tr-md"
                      : "bg-[#F4F8FD] dark:bg-[#12223C] text-[#0B1D49] dark:text-[#E2E8F0] border border-[#E3ECF8] dark:border-[#1E3250] rounded-tl-md"
                )}
              >
                {message.body}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// --- Attachments ----------------------------------------------------------------------------

export function AttachmentList({
  attachments,
  onDownload,
}: {
  attachments: TicketAttachment[];
  onDownload: (attachment: TicketAttachment) => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  if (attachments.length === 0)
    return <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Chưa có tệp đính kèm.</p>;
  return (
    <ul className="space-y-2">
      {attachments.map((attachment) => {
        const Icon = attachment.contentType.startsWith("image/") ? ImageIcon : FileText;
        return (
          <li key={attachment.id}>
            <button
              type="button"
              disabled={busy === attachment.id}
              onClick={async () => {
                setBusy(attachment.id);
                try {
                  await onDownload(attachment);
                } finally {
                  setBusy(null);
                }
              }}
              className="w-full flex items-center gap-3 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] px-3 py-2 text-left hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] transition-colors"
            >
              <Icon className="w-4 h-4 text-[#0866D9] shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block truncate text-xs font-medium text-[#0B1D49] dark:text-white">
                  {attachment.fileName}
                </span>
                <span className="block text-[11px] text-[#64748B]">
                  {formatBytes(attachment.sizeBytes)} · {timeAgo(attachment.createdAt)}
                </span>
              </span>
              {busy === attachment.id ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#64748B]" />
              ) : (
                <Download className="w-4 h-4 text-[#64748B]" />
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** File picker that checks type and size before anything is sent. */
export function AttachmentPicker({
  catalog,
  files,
  onChange,
  max,
  disabled,
}: {
  catalog: Pick<TicketCatalog, "attachmentTypes" | "maxAttachmentBytes">;
  files: File[];
  onChange: (files: File[]) => void;
  max: number;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const accept = catalog.attachmentTypes.map((ext) => `.${ext}`).join(",");

  const add = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      const issue = attachmentProblem(file, catalog);
      if (issue) {
        setProblem(`${file.name}: ${issue}`);
        continue;
      }
      if (next.length >= max) {
        setProblem(`Tối đa ${max} tệp.`);
        break;
      }
      next.push(file);
    }
    onChange(next);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || files.length >= max}
          onClick={() => {
            setProblem(null);
            input.current?.click();
          }}
          className={SECONDARY_BUTTON}
        >
          <Paperclip className="w-3.5 h-3.5" />
          Đính kèm tệp
        </button>
        <span className="text-[11px] text-[#64748B]">
          PDF, JPG, PNG · tối đa {formatBytes(catalog.maxAttachmentBytes)} mỗi tệp
        </span>
        <input
          ref={input}
          type="file"
          multiple
          accept={accept}
          className="hidden"
          onChange={(event) => add(event.target.files)}
        />
      </div>
      {problem && <p className="text-[11px] text-rose-600">{problem}</p>}
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${index}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F8FD] dark:bg-[#12223C] border border-[#E3ECF8] dark:border-[#1E3250] px-2 py-1 text-[11px] text-[#0B1D49] dark:text-white"
            >
              <Paperclip className="w-3 h-3" />
              <span className="max-w-[160px] truncate">{file.name}</span>
              <button
                type="button"
                disabled={disabled}
                aria-label={`Bỏ ${file.name}`}
                onClick={() => onChange(files.filter((_, i) => i !== index))}
              >
                <X className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// --- History --------------------------------------------------------------------------------

export function TicketTimeline({
  ticket,
  catalog,
  viewer,
}: {
  ticket: TicketDetail;
  catalog: TicketCatalog | null;
  viewer: Viewer;
}) {
  const units = Object.fromEntries((catalog?.units ?? []).map((u) => [u.code, u.name]));
  const events = timelineEvents(ticket.events);
  return (
    <ol className="relative space-y-3 border-l border-[#E3ECF8] dark:border-[#1E3250] ml-1.5">
      {events.map((event) => (
        <li key={event.id} className="pl-4 relative">
          <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#0866D9]/70 ring-2 ring-white dark:ring-[#0A1730]" />
          <p className="text-xs text-[#0B1D49] dark:text-[#E2E8F0]">
            {describeEvent(event, units, viewer)}
          </p>
          <time
            dateTime={event.createdAt}
            className="text-[11px] text-[#64748B] dark:text-[#94A3B8]"
          >
            {formatDateTime(event.createdAt)}
          </time>
        </li>
      ))}
    </ol>
  );
}

/**
 * Follows a signed download URL. The storage answers with Content-Disposition: attachment,
 * so the page stays where it is (a new tab opened after an await would be blocked).
 */
export function openUrl(url: string) {
  window.location.assign(url);
}
