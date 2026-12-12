"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRightLeft,
  Bot,
  Loader2,
  Lock,
  Send,
  UserCheck,
} from "lucide-react";
import {
  AttachmentList,
  AttachmentPicker,
  CARD,
  ErrorBanner,
  INPUT,
  KindBadge,
  LoadingBlock,
  PRIMARY_BUTTON,
  PriorityBadge,
  SECONDARY_BUTTON,
  SlaChip,
  StatusBadge,
  TicketThread,
  TicketTimeline,
  errorText,
  openUrl,
  useTicketService,
} from "@/components/tickets/TicketUi";
import { useAuth } from "@/lib/authContext";
import { cn } from "@/lib/utils";
import { BODY_MAX, PRIORITY_LABELS, formatDateTime, isFinished } from "@/lib/tickets";
import type { StaffAction, TicketCatalog, TicketDetail, TicketPriority } from "@/lib/tickets";

const ACTIONS: { value: StaffAction; label: string; hint: string; button: string }[] = [
  {
    value: "reply",
    label: "Trả lời",
    hint: "Sinh viên nhận được câu trả lời; ticket chuyển sang Đã trả lời và tự đóng sau 7 ngày nếu không có phản hồi.",
    button: "Gửi trả lời",
  },
  {
    value: "request_info",
    label: "Yêu cầu bổ sung",
    hint: "Hỏi thêm thông tin; thời hạn xử lý tạm dừng cho tới khi sinh viên trả lời.",
    button: "Gửi yêu cầu bổ sung",
  },
  {
    value: "note",
    label: "Ghi chú nội bộ",
    hint: "Chỉ cán bộ nhìn thấy, sinh viên không được thông báo.",
    button: "Lưu ghi chú",
  },
];

export default function StaffTicketPage() {
  const { id } = useParams<{ id: string }>();
  const service = useTicketService();
  const { user } = useAuth();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [catalog, setCatalog] = useState<TicketCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [action, setAction] = useState<StaffAction>("reply");
  const [message, setMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [forwardUnit, setForwardUnit] = useState("");
  const [forwardReason, setForwardReason] = useState("");
  const [forwardOpen, setForwardOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setTicket(await service.getStaff(id));
      setError(null);
    } catch (err) {
      setError(errorText(err, "Không tải được ticket."));
    }
  }, [service, id]);

  useEffect(() => {
    void load();
    service.catalog().then(setCatalog).catch(() => undefined);
  }, [load, service]);

  const run = async (key: string, task: () => Promise<TicketDetail>) => {
    setBusy(key);
    setActionError(null);
    setNotice(null);
    try {
      setTicket(await task());
      return true;
    } catch (err) {
      setActionError(errorText(err, "Không thực hiện được thao tác."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    if (!ticket || (!message.trim() && files.length === 0)) return;
    setBusy("send");
    setActionError(null);
    setNotice(null);
    try {
      let failed = 0;
      for (const file of files) {
        try {
          await service.staffAttach(ticket.id, file);
        } catch {
          failed += 1;
        }
      }
      // A closed ticket only takes internal notes.
      const kind: StaffAction = isFinished(ticket.status) ? "note" : action;
      setTicket(
        message.trim()
          ? await service.write(ticket.id, message, kind)
          : await service.getStaff(ticket.id)
      );
      setMessage("");
      setFiles([]);
      if (failed) setActionError(`${failed} tệp không tải lên được.`);
    } catch (err) {
      setActionError(errorText(err, "Không gửi được."));
    } finally {
      setBusy(null);
    }
  };

  if (error)
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorBanner message={error} />
      </div>
    );
  if (!ticket) return <LoadingBlock />;

  const finished = isFinished(ticket.status);
  const mine = ticket.assignee?.id === user?.id;
  const current = finished
    ? ACTIONS[2]
    : (ACTIONS.find((a) => a.value === action) ?? ACTIONS[0]);
  const unitTypes = (catalog?.types ?? []).filter((t) => t.unit === ticket.unitCode);
  const otherUnits = (catalog?.units ?? []).filter((u) => u.code !== ticket.unitCode);
  const editable = ticket.canAct && !finished;
  const composerOpen = ticket.canAct && ticket.status !== "cancelled";
  const actions = finished ? ACTIONS.filter((a) => a.value === "note") : ACTIONS;

  return (
    <>
      <BackLink code={ticket.code} />

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="font-mono text-xs text-[#667DAA]">{ticket.code}</span>
            <StatusBadge status={ticket.status} viewer="staff" />
            <KindBadge kind={ticket.kind} />
            <PriorityBadge priority={ticket.priority} />
            <SlaChip ticket={ticket} />
          </div>
          <h1 className="text-xl font-bold text-[#07164F] dark:text-white break-words">{ticket.subject}</h1>
          <p className="text-xs text-[#667DAA] dark:text-[#9CB1D3] mt-1">
            {ticket.requestTypeLabel} · {ticket.unitName} · gửi lúc {formatDateTime(ticket.createdAt)}
            {ticket.origin === "chatbot" && " · tạo từ chatbot"}
          </p>
        </div>
        {editable && !mine && (
          <button
            type="button"
            className={cn(PRIMARY_BUTTON, "self-start bg-[#0866F5]")}
            disabled={busy === "take"}
            onClick={() => void run("take", () => service.take(ticket.id))}
          >
            {busy === "take" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserCheck className="w-3.5 h-3.5" />}
            {ticket.assignee ? `Nhận lại (đang: ${ticket.assignee.name})` : "Nhận xử lý"}
          </button>
        )}
      </div>

      {actionError && <ErrorBanner message={actionError} onClose={() => setActionError(null)} />}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px] items-start">
        <div className="space-y-5 min-w-0">
          {ticket.fields.length > 0 && (
            <section className={cn(CARD, "p-5")}>
              <h2 className="text-sm font-bold text-[#07164F] dark:text-white mb-3">Thông tin sinh viên khai</h2>
              <dl className="grid gap-3 sm:grid-cols-2">
                {ticket.fields.map((field) => (
                  <div key={field.key}>
                    <dt className="text-[11px] text-[#667DAA]">{field.label}</dt>
                    <dd className="text-sm font-medium text-[#07164F] dark:text-white break-words">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white mb-4">Trao đổi</h2>
            <TicketThread ticket={ticket} viewer="staff" />

            {composerOpen && (
              <div className="mt-5 pt-5 border-t border-[#EEF3FA] dark:border-[#16294A] space-y-3">
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Loại phản hồi">
                  {actions.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      role="tab"
                      aria-selected={current.value === item.value}
                      onClick={() => setAction(item.value)}
                      className={cn(
                        "inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                        current.value === item.value
                          ? item.value === "note"
                            ? "bg-amber-500 text-white"
                            : "bg-[#0866F5] text-white"
                          : "bg-[#F4F9FF] dark:bg-[#0F2140] text-[#667DAA] hover:text-[#07164F] dark:hover:text-white"
                      )}
                    >
                      {item.value === "note" && <Lock className="w-3 h-3" />}
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-[#667DAA]">{current.hint}</p>
                <textarea
                  className={cn(
                    INPUT,
                    "min-h-[120px] resize-y",
                    current.value === "note" && "bg-amber-50/60 dark:bg-amber-500/5 border-amber-200 dark:border-amber-500/30"
                  )}
                  value={message}
                  maxLength={BODY_MAX}
                  placeholder={current.value === "note" ? "Ghi chú cho đồng nghiệp…" : "Nội dung gửi sinh viên…"}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={busy === "send"}
                  aria-label="Nội dung"
                />
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {catalog && !finished ? (
                    <AttachmentPicker
                      catalog={catalog}
                      files={files}
                      onChange={setFiles}
                      max={Math.max(0, catalog.maxAttachments - ticket.attachments.length)}
                      disabled={busy === "send"}
                    />
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    className={cn(
                      PRIMARY_BUTTON,
                      "self-end shrink-0",
                      current.value === "note" ? "bg-amber-500 hover:bg-amber-600" : "bg-[#0866F5]"
                    )}
                    disabled={busy === "send" || !message.trim()}
                    onClick={() => void send()}
                  >
                    {busy === "send" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    {current.button}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white mb-3">Sinh viên</h2>
            <p className="text-sm font-semibold text-[#07164F] dark:text-white">{ticket.student?.name ?? "—"}</p>
            <dl className="mt-2 space-y-1 text-xs text-[#667DAA]">
              {ticket.student?.code && <Row label="MSSV" value={ticket.student.code} />}
              {ticket.student?.className && <Row label="Lớp" value={ticket.student.className} />}
              {ticket.student?.department && <Row label="Khoa" value={ticket.student.department} />}
              {ticket.student?.email && <Row label="Email" value={ticket.student.email} />}
            </dl>
            {ticket.origin === "chatbot" && (
              <p className="mt-3 flex items-start gap-1.5 text-[11px] text-[#667DAA]">
                <Bot className="w-3.5 h-3.5 shrink-0 mt-px" />
                Sinh viên tạo ticket sau khi hỏi chatbot.
              </p>
            )}
          </section>

          <section className={cn(CARD, "p-5 space-y-3")}>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white">Phân loại</h2>
            <div className="text-xs text-[#667DAA]">
              Người xử lý:{" "}
              <span className="font-medium text-[#07164F] dark:text-white">
                {ticket.assignee ? (mine ? "Bạn" : ticket.assignee.name) : "Chưa nhận"}
              </span>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#667DAA]">Mức ưu tiên</span>
              <select
                className={INPUT}
                value={ticket.priority}
                disabled={!editable || busy === "priority"}
                onChange={(e) =>
                  void run("priority", () =>
                    service.update(ticket.id, { priority: e.target.value as TicketPriority })
                  )
                }
              >
                {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#667DAA]">Loại yêu cầu</span>
              <select
                className={INPUT}
                value={ticket.requestType}
                disabled={!editable || busy === "type" || unitTypes.length === 0}
                onChange={(e) =>
                  void run("type", () => service.update(ticket.id, { requestType: e.target.value }))
                }
              >
                {unitTypes.length === 0 && <option value={ticket.requestType}>{ticket.requestTypeLabel}</option>}
                {unitTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>

            {editable && (
              <div className="pt-2 border-t border-[#EEF3FA] dark:border-[#16294A]">
                {!forwardOpen ? (
                  <button type="button" className={cn(SECONDARY_BUTTON, "w-full")} onClick={() => setForwardOpen(true)}>
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    Chuyển bộ phận khác
                  </button>
                ) : (
                  <div className="space-y-2">
                    <select
                      className={INPUT}
                      value={forwardUnit}
                      onChange={(e) => setForwardUnit(e.target.value)}
                      aria-label="Bộ phận nhận"
                    >
                      <option value="">Chọn bộ phận nhận…</option>
                      {otherUnits.map((u) => (
                        <option key={u.code} value={u.code}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <textarea
                      className={cn(INPUT, "min-h-[70px]")}
                      value={forwardReason}
                      maxLength={500}
                      placeholder="Lý do chuyển (sinh viên cũng thấy lý do này)"
                      onChange={(e) => setForwardReason(e.target.value)}
                      aria-label="Lý do chuyển"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className={cn(PRIMARY_BUTTON, "flex-1 bg-[#0866F5]")}
                        disabled={!forwardUnit || forwardReason.trim().length < 5 || busy === "forward"}
                        onClick={async () => {
                          const unitName = otherUnits.find((u) => u.code === forwardUnit)?.name;
                          if (await run("forward", () => service.forward(ticket.id, forwardUnit, forwardReason))) {
                            setForwardOpen(false);
                            setForwardReason("");
                            setForwardUnit("");
                            setNotice(`Đã chuyển ${ticket.code} sang ${unitName}. Ticket rời khỏi hàng đợi của bạn.`);
                          }
                        }}
                      >
                        {busy === "forward" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Chuyển
                      </button>
                      <button type="button" className={SECONDARY_BUTTON} onClick={() => setForwardOpen(false)}>
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white mb-3">
              Tệp đính kèm ({ticket.attachments.length})
            </h2>
            <AttachmentList
              attachments={ticket.attachments}
              onDownload={async (attachment) => {
                try {
                  openUrl(await service.staffDownloadUrl(ticket.id, attachment.id));
                } catch (err) {
                  setActionError(errorText(err, "Không tải được tệp."));
                }
              }}
            />
          </section>

          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white mb-3">Lịch sử xử lý</h2>
            <TicketTimeline ticket={ticket} catalog={catalog} viewer="staff" />
            {ticket.satisfaction && (
              <p className="mt-3 text-xs text-[#667DAA]">Sinh viên đánh giá {ticket.satisfaction}/5.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <dt className="w-12 shrink-0">{label}</dt>
      <dd className="text-[#07164F] dark:text-white break-all">{value}</dd>
    </div>
  );
}

function BackLink({ code }: { code?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-[#667DAA]">
      <Link href="/staff/tickets" className="hover:text-[#0866F5] flex items-center gap-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Yêu cầu hỗ trợ</span>
      </Link>
      {code && (
        <>
          <span>/</span>
          <span className="text-[#07164F] dark:text-white font-medium">{code}</span>
        </>
      )}
    </div>
  );
}
