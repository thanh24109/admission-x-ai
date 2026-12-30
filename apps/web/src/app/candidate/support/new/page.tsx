"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Building2, Check, Clock, Loader2, Lock, Send } from "lucide-react";
import { CandidateLayout } from "@/components/candidate/layout/CandidateLayout";
import {
  AttachmentPicker,
  CARD,
  ErrorBanner,
  INPUT,
  LoadingBlock,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  errorText,
  useTicketService,
} from "@/components/tickets/TicketUi";
import { cn } from "@/lib/utils";
import {
  BODY_MAX,
  SUBJECT_MAX,
  fieldsPayload,
  newIdempotencyKey,
  validateTicketForm,
} from "@/lib/tickets";
import { clearTicketDraft, readTicketDraft } from "@/lib/ticketDraft";
import type { CatalogField, RequestType, TicketCatalog } from "@/lib/tickets";

export default function NewSupportTicketPage() {
  return (
    <CandidateLayout>
      <Suspense fallback={<LoadingBlock />}>
        <NewTicketForm />
      </Suspense>
    </CandidateLayout>
  );
}

function slaHint(hours: number): string {
  return `${hours} giờ`;
}

function NewTicketForm() {
  const service = useTicketService();
  const router = useRouter();
  const params = useSearchParams();
  // The chatbot links here with what it gathered (PLAN §7): the student reviews it before sending.
  // A chat draft comes through sessionStorage (?draft=1): its text stays out of the URL.
  const [draft] = useState(() => (params.get("draft") ? readTicketDraft() : null));
  const conversationId = draft?.conversationId ?? params.get("conversation") ?? undefined;
  const presetType = draft?.requestType ?? params.get("type") ?? "";

  const [catalog, setCatalog] = useState<TicketCatalog | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [unit, setUnit] = useState("");
  const [typeId, setTypeId] = useState("");
  const [subject, setSubject] = useState(draft?.subject ?? params.get("subject") ?? "");
  const [body, setBody] = useState(draft?.body ?? params.get("body") ?? "");
  const [fields, setFields] = useState<Record<string, string>>(draft?.fields ?? {});
  const [files, setFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey] = useState(newIdempotencyKey);

  useEffect(() => {
    let alive = true;
    service
      .catalog()
      .then((data) => {
        if (!alive) return;
        setCatalog(data);
        const preset = data.types.find((t) => t.id === presetType);
        if (preset) {
          setUnit(preset.unit);
          setTypeId(preset.id);
        }
      })
      .catch((err) => alive && setLoadError(errorText(err, "Không tải được danh mục yêu cầu.")));
    return () => {
      alive = false;
    };
  }, [service, presetType]);

  const types = useMemo(
    () => (catalog?.types ?? []).filter((t) => t.unit === unit),
    [catalog, unit]
  );
  const type: RequestType | undefined = catalog?.types.find((t) => t.id === typeId);

  const chooseUnit = (code: string) => {
    setUnit(code);
    setTypeId("");
    setFields({});
    setErrors({});
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!catalog) return;
    const found = validateTicketForm({ requestType: typeId, subject, body, fields }, type);
    setErrors(found);
    if (Object.keys(found).length > 0 || !type) {
      setSubmitError("Hãy kiểm tra lại các ô được đánh dấu.");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const ticket = await service.create({
        requestType: type.id,
        subject,
        body,
        fields: fieldsPayload(type, fields),
        idempotencyKey,
        conversationId,
        origin: conversationId ? "chatbot" : "form",
      });
      clearTicketDraft();
      let failed = 0;
      for (const file of files) {
        try {
          await service.attach(ticket.id, file);
        } catch {
          failed += 1;
        }
      }
      router.push(
        `/candidate/support/${ticket.id}?created=1${failed ? `&upload_failed=${failed}` : ""}`
      );
    } catch (err) {
      setSubmitError(errorText(err, "Không gửi được yêu cầu. Vui lòng thử lại."));
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-2">
        <Link href="/candidate/support" className="hover:text-[#0866D9] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Yêu cầu hỗ trợ</span>
        </Link>
        <span>/</span>
        <span className="text-[#0B1D49] dark:text-white font-medium">Gửi yêu cầu mới</span>
      </div>

      <div className="mb-5">
        <h1 className="text-xl font-bold text-[#0B1D49] dark:text-white">Gửi yêu cầu mới</h1>
        <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] mt-0.5">
          Chọn đúng bộ phận và loại yêu cầu để được xử lý nhanh nhất.
          {conversationId && " Nội dung dưới đây được chatbot điền sẵn, bạn có thể sửa trước khi gửi."}
        </p>
      </div>

      {loadError && <ErrorBanner message={loadError} />}
      {!catalog && !loadError && <LoadingBlock />}

      {catalog && (
        <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] items-start" noValidate>
          <div className="space-y-5 min-w-0">
            {/* 1. Unit */}
            <section className={cn(CARD, "p-5")}>
              <StepTitle n={1} title="Bộ phận tiếp nhận" />
              <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Bộ phận tiếp nhận">
                {catalog.units.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    role="radio"
                    aria-checked={unit === item.code}
                    onClick={() => chooseUnit(item.code)}
                    className={cn(
                      "relative text-left rounded-xl border p-3.5 transition-colors",
                      unit === item.code
                        ? "border-[#0866D9] bg-[#F4F8FD] dark:bg-[#12223C] ring-1 ring-[#0866D9]"
                        : "border-[#E3ECF8] dark:border-[#1E3250] hover:border-[#9DC0EE]"
                    )}
                  >
                    {unit === item.code && (
                      <Check className="absolute top-3 right-3 w-4 h-4 text-[#0866D9]" />
                    )}
                    <Building2 className="w-4 h-4 text-[#0866D9] mb-2" />
                    <span className="block text-sm font-semibold text-[#0B1D49] dark:text-white pr-5">
                      {item.name}
                    </span>
                    <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 leading-snug">
                      {item.description}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* 2. Type */}
            {unit && (
              <section className={cn(CARD, "p-5")}>
                <StepTitle n={2} title="Loại yêu cầu" />
                {errors.requestType && <p className="text-[11px] text-rose-600 mb-2">{errors.requestType}</p>}
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Loại yêu cầu">
                  {types.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={typeId === item.id}
                      onClick={() => {
                        setTypeId(item.id);
                        setFields({});
                      }}
                      className={cn(
                        "text-left rounded-xl border px-3.5 py-3 transition-colors",
                        typeId === item.id
                          ? "border-[#0866D9] bg-[#F4F8FD] dark:bg-[#12223C] ring-1 ring-[#0866D9]"
                          : "border-[#E3ECF8] dark:border-[#1E3250] hover:border-[#9DC0EE]"
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-sm font-medium text-[#0B1D49] dark:text-white">
                        {item.kind === "confidential" && <Lock className="w-3.5 h-3.5 text-rose-500" />}
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug">
                        {item.description}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 3. Details */}
            {type && (
              <section className={cn(CARD, "p-5 space-y-4")}>
                <StepTitle n={3} title="Nội dung yêu cầu" />
                {type.kind === "confidential" && (
                  <p className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300">
                    <Lock className="w-3.5 h-3.5 shrink-0 mt-px" />
                    Yêu cầu bảo mật: chỉ cán bộ phụ trách được xem, nội dung không được dùng để huấn luyện chatbot.
                  </p>
                )}

                {type.fields.length > 0 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {type.fields.map((field) => (
                      <DynamicField
                        key={field.key}
                        field={field}
                        value={fields[field.key] ?? ""}
                        error={errors[`field:${field.key}`]}
                        onChange={(value) => setFields((prev) => ({ ...prev, [field.key]: value }))}
                      />
                    ))}
                  </div>
                )}

                <Field label="Tiêu đề" required error={errors.subject} htmlFor="ticket-subject">
                  <input
                    id="ticket-subject"
                    className={INPUT}
                    value={subject}
                    maxLength={SUBJECT_MAX}
                    placeholder="Tóm tắt ngắn gọn vấn đề của bạn"
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </Field>

                <Field
                  label="Mô tả chi tiết"
                  required
                  error={errors.body}
                  htmlFor="ticket-body"
                  hint={`${body.length}/${BODY_MAX}`}
                >
                  <textarea
                    id="ticket-body"
                    className={cn(INPUT, "min-h-[140px] resize-y")}
                    value={body}
                    maxLength={BODY_MAX}
                    placeholder="Trình bày rõ hoàn cảnh, thời điểm và điều bạn cần nhà trường hỗ trợ."
                    onChange={(e) => setBody(e.target.value)}
                  />
                </Field>

                <AttachmentPicker
                  catalog={catalog}
                  files={files}
                  onChange={setFiles}
                  max={catalog.maxAttachments}
                  disabled={submitting}
                />
              </section>
            )}
          </div>

          {/* Summary */}
          <aside className={cn(CARD, "p-5 space-y-4 lg:sticky lg:top-24")}>
            <h2 className="text-sm font-bold text-[#0B1D49] dark:text-white">Tóm tắt</h2>
            <dl className="space-y-3 text-xs">
              <SummaryRow
                label="Bộ phận"
                value={catalog.units.find((u) => u.code === unit)?.name ?? "Chưa chọn"}
              />
              <SummaryRow label="Loại yêu cầu" value={type?.label ?? "Chưa chọn"} />
              {type && (
                <div className="flex items-start gap-2 rounded-xl bg-[#F4F8FD] dark:bg-[#12223C] px-3 py-2 text-[11px] text-[#0B1D49] dark:text-[#E2E8F0]">
                  <Clock className="w-3.5 h-3.5 text-[#0866D9] shrink-0 mt-px" />
                  Thời hạn phản hồi dự kiến: {slaHint(type.slaHours)}.
                </div>
              )}
            </dl>
            {submitError && <ErrorBanner message={submitError} onClose={() => setSubmitError(null)} />}
            <div className="flex flex-col gap-2">
              <button type="submit" className={PRIMARY_BUTTON} disabled={submitting || !type}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {submitting ? "Đang gửi…" : "Gửi yêu cầu"}
              </button>
              <Link href="/candidate/support" className={SECONDARY_BUTTON}>
                Hủy
              </Link>
            </div>
          </aside>
        </form>
      )}
    </>
  );
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-bold text-[#0B1D49] dark:text-white mb-3">
      <span className="w-5 h-5 rounded-full bg-[#0866D9] text-white text-[11px] flex items-center justify-center">
        {n}
      </span>
      {title}
    </h2>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{label}</dt>
      <dd className="font-medium text-[#0B1D49] dark:text-white">{value}</dd>
    </div>
  );
}

function Field({
  label,
  required,
  error,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={htmlFor} className="text-xs font-semibold text-[#0B1D49] dark:text-white">
          {label}
          {required && <span className="text-rose-500"> *</span>}
        </label>
        {hint && <span className="text-[11px] text-[#94A3B8]">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}

function DynamicField({
  field,
  value,
  error,
  onChange,
}: {
  field: CatalogField;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `field-${field.key}`;
  const wide = field.type === "textarea";
  let control: React.ReactNode;
  if (field.type === "select") {
    control = (
      <select id={id} className={INPUT} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Chọn…</option>
        {field.options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  } else if (field.type === "textarea") {
    control = (
      <textarea
        id={id}
        className={cn(INPUT, "min-h-[80px] resize-y")}
        value={value}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  } else {
    control = (
      <input
        id={id}
        type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
        className={INPUT}
        value={value}
        min={field.min}
        max={field.max}
        placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return (
    <div className={cn(wide && "sm:col-span-2")}>
      <Field label={field.label} required={field.required} error={error} htmlFor={id}>
        {control}
      </Field>
    </div>
  );
}
