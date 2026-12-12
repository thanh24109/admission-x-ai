"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquareReply,
  Star,
  XCircle,
} from "lucide-react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import {
  AttachmentList,
  AttachmentPicker,
  CARD,
  ErrorBanner,
  INPUT,
  KindBadge,
  LoadingBlock,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  StatusBadge,
  TicketThread,
  TicketTimeline,
  errorText,
  openUrl,
  useTicketService,
} from "@/components/tickets/TicketUi";
import { cn } from "@/lib/utils";
import { BODY_MAX, canStudentCancel, formatDateTime, isFinished } from "@/lib/tickets";
import type { TicketCatalog, TicketDetail } from "@/lib/tickets";

export default function StudentTicketPage() {
  return (
    <CandidateLayout>
      <Suspense fallback={<LoadingBlock />}>
        <StudentTicket />
      </Suspense>
    </CandidateLayout>
  );
}

function StudentTicket() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const service = useTicketService();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [catalog, setCatalog] = useState<TicketCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<null | "reply" | "close" | "cancel">(null);
  const [rating, setRating] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const uploadFailed = Number(params.get("upload_failed") ?? 0);

  const load = useCallback(async () => {
    try {
      setTicket(await service.getMine(id));
      setError(null);
    } catch (err) {
      setError(errorText(err, "Không tải được yêu cầu."));
    }
  }, [service, id]);

  useEffect(() => {
    void load();
    service.catalog().then(setCatalog).catch(() => undefined);
  }, [load, service]);

  const run = async (kind: "reply" | "close" | "cancel", action: () => Promise<TicketDetail>) => {
    setBusy(kind);
    setActionError(null);
    try {
      setTicket(await action());
      return true;
    } catch (err) {
      setActionError(errorText(err, "Không thực hiện được thao tác."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const sendReply = async () => {
    if (!ticket || (!reply.trim() && files.length === 0)) return;
    setBusy("reply");
    setActionError(null);
    try {
      let failed = 0;
      for (const file of files) {
        try {
          await service.attach(ticket.id, file);
        } catch {
          failed += 1;
        }
      }
      const next = reply.trim()
        ? await service.reply(ticket.id, reply)
        : await service.getMine(ticket.id);
      setTicket(next);
      setReply("");
      setFiles([]);
      if (failed) setActionError(`${failed} tệp không tải lên được, bạn hãy thử lại.`);
    } catch (err) {
      setActionError(errorText(err, "Không gửi được phản hồi."));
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

  return (
    <>
      <BackLink code={ticket.code} />

      {params.get("created") && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Đã gửi yêu cầu {ticket.code} tới {ticket.unitName}. Bạn sẽ nhận thông báo khi cán bộ trả lời.
            {uploadFailed > 0 && ` Lưu ý: ${uploadFailed} tệp đính kèm chưa tải lên được, hãy gửi lại bên dưới.`}
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="font-mono text-xs text-[#64748B]">{ticket.code}</span>
            <StatusBadge status={ticket.status} viewer="student" />
            {ticket.kind === "confidential" && <KindBadge kind={ticket.kind} />}
          </div>
          <h1 className="text-xl font-bold text-[#0B1D49] dark:text-white break-words">{ticket.subject}</h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
            {ticket.requestTypeLabel} · {ticket.unitName} · gửi lúc {formatDateTime(ticket.createdAt)}
          </p>
        </div>
        {canStudentCancel(ticket.status) && (
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            className={cn(SECONDARY_BUTTON, "self-start text-rose-600 dark:text-rose-400")}
          >
            <XCircle className="w-3.5 h-3.5" />
            Hủy yêu cầu
          </button>
        )}
      </div>

      {confirmCancel && (
        <div className={cn(CARD, "p-4 mb-4 border-rose-200 dark:border-rose-500/40")}>
          <p className="text-sm text-[#0B1D49] dark:text-white font-medium">Hủy yêu cầu {ticket.code}?</p>
          <p className="text-xs text-[#64748B] mt-1">
            Cán bộ sẽ không xử lý tiếp. Nếu cần, bạn có thể gửi một yêu cầu mới sau.
          </p>
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              className={cn(PRIMARY_BUTTON, "bg-rose-600 hover:bg-rose-700")}
              disabled={busy === "cancel"}
              onClick={async () => {
                if (await run("cancel", () => service.cancel(ticket.id))) setConfirmCancel(false);
              }}
            >
              {busy === "cancel" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Xác nhận hủy
            </button>
            <button type="button" className={SECONDARY_BUTTON} onClick={() => setConfirmCancel(false)}>
              Giữ lại
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div className="mb-4">
          <ErrorBanner message={actionError} onClose={() => setActionError(null)} />
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        <div className="space-y-5 min-w-0">
          {ticket.status === "waiting_student" && (
            <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs text-violet-800 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-200">
              Cán bộ cần bạn bổ sung thông tin. Hãy trả lời bên dưới; thời hạn xử lý tạm dừng cho tới khi bạn phản hồi.
            </div>
          )}

          {ticket.status === "answered" && (
            <section className={cn(CARD, "p-5 border-emerald-200 dark:border-emerald-500/40")}>
              <h2 className="text-sm font-bold text-[#0B1D49] dark:text-white">Vấn đề của bạn đã được giải quyết?</h2>
              <p className="text-xs text-[#64748B] mt-1">
                Đánh giá và đóng yêu cầu, hoặc trả lời bên dưới nếu bạn còn thắc mắc. Yêu cầu tự đóng sau 7 ngày không có phản hồi.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <div className="flex" role="radiogroup" aria-label="Mức độ hài lòng">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={rating === n}
                      aria-label={`${n} sao`}
                      onClick={() => setRating(n)}
                      className="p-0.5"
                    >
                      <Star
                        className={cn(
                          "w-5 h-5",
                          n <= rating ? "fill-amber-400 text-amber-400" : "text-[#CBD5E1]"
                        )}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={PRIMARY_BUTTON}
                  disabled={busy === "close"}
                  onClick={() => void run("close", () => service.close(ticket.id, rating || undefined))}
                >
                  {busy === "close" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  Đã giải quyết, đóng yêu cầu
                </button>
              </div>
            </section>
          )}

          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#0B1D49] dark:text-white mb-4">Trao đổi</h2>
            <TicketThread ticket={ticket} viewer="student" />

            {!finished ? (
              <div className="mt-5 pt-5 border-t border-[#EEF3FA] dark:border-[#16294A] space-y-3">
                <label htmlFor="reply" className="text-xs font-semibold text-[#0B1D49] dark:text-white">
                  {ticket.status === "waiting_student" ? "Bổ sung thông tin" : "Gửi thêm cho cán bộ"}
                </label>
                <textarea
                  id="reply"
                  className={cn(INPUT, "min-h-[100px] resize-y")}
                  value={reply}
                  maxLength={BODY_MAX}
                  placeholder="Nhập nội dung…"
                  onChange={(e) => setReply(e.target.value)}
                  disabled={busy === "reply"}
                />
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {catalog && (
                    <AttachmentPicker
                      catalog={catalog}
                      files={files}
                      onChange={setFiles}
                      max={Math.max(0, catalog.maxAttachments - ticket.attachments.length)}
                      disabled={busy === "reply"}
                    />
                  )}
                  <button
                    type="button"
                    className={cn(PRIMARY_BUTTON, "self-end shrink-0")}
                    disabled={busy === "reply" || (!reply.trim() && files.length === 0)}
                    onClick={() => void sendReply()}
                  >
                    {busy === "reply" ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MessageSquareReply className="w-3.5 h-3.5" />
                    )}
                    Gửi
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-5 pt-4 border-t border-[#EEF3FA] dark:border-[#16294A] text-xs text-[#64748B]">
                Yêu cầu đã {ticket.status === "cancelled" ? "hủy" : "đóng"}
                {ticket.closedAt ? ` lúc ${formatDateTime(ticket.closedAt)}` : ""}.{" "}
                {ticket.satisfaction ? `Bạn đánh giá ${ticket.satisfaction}/5. ` : ""}
                <Link href="/candidate/support/new" className="text-[#0866D9] hover:underline">
                  Gửi yêu cầu mới
                </Link>
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          {ticket.fields.length > 0 && (
            <section className={cn(CARD, "p-5")}>
              <h2 className="text-sm font-bold text-[#0B1D49] dark:text-white mb-3">Thông tin đã khai</h2>
              <dl className="space-y-2.5">
                {ticket.fields.map((field) => (
                  <div key={field.key}>
                    <dt className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{field.label}</dt>
                    <dd className="text-xs font-medium text-[#0B1D49] dark:text-white break-words">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#0B1D49] dark:text-white mb-3">
              Tệp đính kèm ({ticket.attachments.length})
            </h2>
            <AttachmentList
              attachments={ticket.attachments}
              onDownload={async (attachment) => {
                try {
                  openUrl(await service.downloadUrl(ticket.id, attachment.id));
                } catch (err) {
                  setActionError(errorText(err, "Không tải được tệp."));
                }
              }}
            />
          </section>

          <section className={cn(CARD, "p-5")}>
            <h2 className="text-sm font-bold text-[#0B1D49] dark:text-white mb-3">Lịch sử xử lý</h2>
            <TicketTimeline ticket={ticket} catalog={catalog} viewer="student" />
          </section>
        </aside>
      </div>
    </>
  );
}

function BackLink({ code }: { code?: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
      <Link href="/candidate/support" className="hover:text-[#0866D9] flex items-center gap-1">
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Yêu cầu hỗ trợ</span>
      </Link>
      {code && (
        <>
          <span>/</span>
          <span className="text-[#0B1D49] dark:text-white font-medium">{code}</span>
        </>
      )}
    </div>
  );
}
