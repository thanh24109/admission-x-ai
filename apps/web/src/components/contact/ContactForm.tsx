"use client";

import React, { useState } from "react";
import { Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CONTACT_MESSAGE_MAX,
  contactLinks,
  EMPTY_CONTACT,
  validateContact,
  type ContactErrors,
  type ContactLinks,
  type ContactMessage,
} from "@/lib/contact";
import { EPU_FOOTER } from "@/data/footer";

const FIELDS: {
  key: Exclude<keyof ContactMessage, "message">;
  label: string;
  required?: boolean;
  props: React.ComponentProps<typeof Input>;
}[] = [
  { key: "name", label: "Họ và tên", required: true, props: { autoComplete: "name", maxLength: 100, placeholder: "Nguyễn Văn An" } },
  { key: "email", label: "Email", required: true, props: { type: "email", autoComplete: "email", maxLength: 254, placeholder: "ten@gmail.com" } },
  { key: "phone", label: "Số điện thoại", props: { type: "tel", autoComplete: "tel", maxLength: 20, placeholder: "0987 654 321" } },
  { key: "subject", label: "Tiêu đề", required: true, props: { maxLength: 150, placeholder: "Nội dung cần liên hệ" } },
];

/** Writes the message as an e-mail to the university; the visitor sends it from their own mailbox. */
export function ContactForm() {
  const [data, setData] = useState<ContactMessage>(EMPTY_CONTACT);
  const [errors, setErrors] = useState<ContactErrors>({});
  const [links, setLinks] = useState<ContactLinks | null>(null);

  const update = (key: keyof ContactMessage, value: string) => {
    setData((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setLinks(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateContact(data);
    setErrors(found);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      document.getElementById(`contact-${firstInvalid}`)?.focus();
      return;
    }
    const next = contactLinks(data);
    setLinks(next);
    window.location.href = next.mailto;
  };

  const describe = (key: keyof ContactMessage) => ({
    id: `contact-${key}`,
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": errors[key] ? `contact-${key}-error` : undefined,
  });

  const errorText = (key: keyof ContactMessage) =>
    errors[key] && (
      <p id={`contact-${key}-error`} className="text-xs text-rose-600 dark:text-rose-400">
        {errors[key]}
      </p>
    );

  const labelFor = (key: keyof ContactMessage, label: string, required?: boolean) => (
    <Label htmlFor={`contact-${key}`} className="text-sm font-semibold text-school-navy dark:text-slate-200">
      {label} {required && <span className="text-rose-600">*</span>}
    </Label>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {FIELDS.map(({ key, label, required, props }) => (
          <div key={key} className="space-y-1.5">
            {labelFor(key, label, required)}
            <Input
              {...props}
              {...describe(key)}
              value={data[key]}
              onChange={(e) => update(key, e.target.value)}
              className="h-11 text-sm"
            />
            {errorText(key)}
          </div>
        ))}
      </div>

      <div className="space-y-1.5">
        {labelFor("message", "Nội dung", true)}
        <textarea
          {...describe("message")}
          value={data.message}
          onChange={(e) => update("message", e.target.value)}
          rows={6}
          maxLength={CONTACT_MESSAGE_MAX}
          placeholder="Bạn cần nhà trường hỗ trợ điều gì?"
          className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {errorText("message")}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button
          type="submit"
          className="h-11 px-6 gap-2 bg-school-navy text-white hover:bg-school-navy/90 dark:bg-amber-400 dark:text-amber-950 dark:hover:bg-amber-300"
        >
          <Send className="h-4 w-4" />
          Soạn email gửi trường
        </Button>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Mở ứng dụng email của bạn với nội dung đã điền sẵn.
        </p>
      </div>

      {links && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 text-sm text-slate-700 dark:text-slate-200"
        >
          <p>
            Hãy bấm <strong>Gửi</strong> trong ứng dụng email để hoàn tất. Nếu không thấy ứng dụng nào mở ra:
          </p>
          <a
            href={links.gmail}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 font-semibold text-school-navy dark:text-amber-400 hover:underline"
          >
            <Mail className="h-4 w-4" />
            Gửi bằng Gmail tới {EPU_FOOTER.contacts.email}
          </a>
        </div>
      )}
    </form>
  );
}
