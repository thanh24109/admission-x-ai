"use client";

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, CircleHelp, Loader2, Pencil, Plus, RotateCw, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { ApiError } from "@/lib/apiClient";
import type { Faq, FaqFormData } from "@/lib/chatConversations";
import { createChatService } from "@/services/chatService";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const SEARCH_DEBOUNCE_MS = 300;
const EMPTY_FORM: FaqFormData = { question: "", answer: "", isPublished: true };

const errorText = (error: unknown, fallback: string) => (error instanceof ApiError ? error.message : fallback);

const BUTTON_PRIMARY =
  "inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold bg-[#0866F5] text-white hover:bg-[#0756B5] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors";
const BUTTON_SECONDARY =
  "inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border border-[#E3ECF8] dark:border-[#1E3250] text-slate-700 dark:text-slate-200 hover:bg-[#F4F8FD] dark:hover:bg-[#12223C] disabled:opacity-60 cursor-pointer transition-colors";
const FIELD =
  "w-full rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#071328] px-3 py-2 text-xs text-[#07164F] dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40";

/** Questions with approved answers, matched before RAG in the chat. Deleting needs ADMIN. */
export function FaqContent() {
  const { authFetch, user } = useAuth();
  const service = useMemo(() => createChatService(authFetch), [authFetch]);
  const canDelete = user?.role === "ADMIN";

  const [faqs, setFaqs] = useState<Faq[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Faq | "new" | null>(null);
  const [form, setForm] = useState<FaqFormData>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Faq | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setFaqs(await service.listFaqs(query || undefined));
      setLoadError(null);
    } catch (error) {
      setLoadError(errorText(error, "Không tải được danh sách câu hỏi thường gặp."));
    }
  }, [service, query]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const open = (target: Faq | "new") => {
    setEditing(target);
    setFormError(null);
    setForm(
      target === "new"
        ? EMPTY_FORM
        : { question: target.question, answer: target.answer, isPublished: target.isPublished }
    );
  };

  const replace = (updated: Faq) => setFaqs((prev) => prev?.map((f) => (f.id === updated.id ? updated : f)) ?? null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (form.question.trim().length < 5 || !form.answer.trim()) {
      setFormError("Nhập câu hỏi (ít nhất 5 ký tự) và câu trả lời.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const saved = editing === "new" ? await service.createFaq(form) : await service.updateFaq((editing as Faq).id, form);
      setEditing(null);
      await load();
      setNotice(
        saved.hasEmbedding
          ? { text: "Đã lưu câu hỏi thường gặp.", ok: true }
          : { text: "Đã lưu, nhưng chưa tạo được embedding: chỉ câu hỏi đúng nguyên văn mới khớp.", ok: false }
      );
    } catch (error) {
      setFormError(errorText(error, "Không lưu được câu hỏi."));
    } finally {
      setSaving(false);
    }
  };

  const togglePublished = async (faq: Faq) => {
    setBusyId(faq.id);
    try {
      replace(await service.updateFaq(faq.id, { isPublished: !faq.isPublished }));
    } catch (error) {
      setNotice({ text: errorText(error, "Không cập nhật được."), ok: false });
    } finally {
      setBusyId(null);
    }
  };

  const embed = async (faq: Faq) => {
    setBusyId(faq.id);
    try {
      replace(await service.embedFaq(faq.id));
      setNotice({ text: "Đã tạo embedding cho câu hỏi.", ok: true });
    } catch (error) {
      setNotice({ text: errorText(error, "Không tạo được embedding."), ok: false });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await service.deleteFaq(deleting.id);
      setFaqs((prev) => prev?.filter((f) => f.id !== deleting.id) ?? null);
      setDeleting(null);
      setNotice({ text: "Đã xóa câu hỏi thường gặp.", ok: true });
    } catch (error) {
      setNotice({ text: errorText(error, "Không xóa được."), ok: false });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#07164F] dark:text-white">Câu hỏi thường gặp</h1>
          <p className="mt-1 max-w-2xl text-xs text-[#64748B] dark:text-[#94A3B8]">
            Chat so câu hỏi của người dùng với các câu hỏi đã đăng ở đây trước. Hỏi cùng một điều thì trả nguyên câu trả
            lời đã duyệt; không khớp mới tìm trong tài liệu.
          </p>
        </div>
        <button type="button" onClick={() => open("new")} className={BUTTON_PRIMARY}>
          <Plus className="w-3.5 h-3.5" />
          Thêm câu hỏi
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo câu hỏi..."
          aria-label="Tìm câu hỏi thường gặp"
          className={cn(FIELD, "h-9 pl-9")}
        />
      </div>

      {notice && (
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 rounded-xl px-3 py-2 text-xs",
            notice.ok
              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
          )}
        >
          {notice.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
          {notice.text}
        </p>
      )}
      {loadError && <p className="text-xs text-rose-600 dark:text-rose-400">{loadError}</p>}
      {faqs === null && !loadError && (
        <p className="flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Đang tải...
        </p>
      )}
      {faqs?.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-10 text-center">
          <CircleHelp className="w-7 h-7 text-slate-300 dark:text-slate-600" />
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            {query ? "Không có câu hỏi nào khớp tìm kiếm." : "Chưa có câu hỏi thường gặp nào."}
          </p>
        </div>
      )}

      <ul className="space-y-2">
        {faqs?.map((faq) => (
          <li
            key={faq.id}
            className="rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-sm font-bold text-[#07164F] dark:text-white">{faq.question}</h2>
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-300">{faq.answer}</p>
                <p className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full font-semibold",
                      faq.isPublished
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    )}
                  >
                    {faq.isPublished ? "Đã đăng" : "Nháp"}
                  </span>
                  {faq.category && <span className="font-semibold">{faq.category}</span>}
                  <span>Đã dùng {faq.useCount} lần</span>
                  <span>Cập nhật {faq.updatedAt}</span>
                  {faq.sourceUrl && (
                    <a
                      href={faq.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#0866F5] dark:text-[#3B82F6] hover:underline"
                    >
                      Nguồn
                    </a>
                  )}
                  {!faq.hasEmbedding && (
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      Chưa có embedding: chỉ khớp đúng nguyên văn
                    </span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {!faq.hasEmbedding && (
                  <button type="button" disabled={busyId === faq.id} onClick={() => embed(faq)} className={BUTTON_SECONDARY}>
                    <RotateCw className="w-3.5 h-3.5" />
                    Tạo embedding
                  </button>
                )}
                <button type="button" disabled={busyId === faq.id} onClick={() => togglePublished(faq)} className={BUTTON_SECONDARY}>
                  {faq.isPublished ? "Ẩn" : "Đăng"}
                </button>
                <button type="button" onClick={() => open(faq)} className={BUTTON_SECONDARY}>
                  <Pencil className="w-3.5 h-3.5" />
                  Sửa
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setDeleting(faq)}
                    aria-label={`Xóa câu hỏi: ${faq.question}`}
                    className="inline-flex items-center justify-center h-9 w-9 rounded-xl text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={editing !== null} onOpenChange={(value) => !value && setEditing(null)}>
        <DialogContent className="max-w-xl bg-white dark:bg-[#0A1730] border-[#E3ECF8] dark:border-[#1E3250]">
          <form onSubmit={submit} className="space-y-3">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
                {editing === "new" ? "Thêm câu hỏi thường gặp" : "Sửa câu hỏi thường gặp"}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Câu trả lời được gửi nguyên văn cho người hỏi, nên hãy kiểm tra kỹ số liệu và điều kiện.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1">
              <label htmlFor="faq-question" className="text-xs font-semibold text-[#07164F] dark:text-white">
                Câu hỏi
              </label>
              <input
                id="faq-question"
                value={form.question}
                maxLength={500}
                onChange={(e) => setForm({ ...form, question: e.target.value })}
                className={FIELD}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="faq-answer" className="text-xs font-semibold text-[#07164F] dark:text-white">
                Câu trả lời đã duyệt
              </label>
              <textarea
                id="faq-answer"
                value={form.answer}
                rows={7}
                maxLength={10000}
                onChange={(e) => setForm({ ...form, answer: e.target.value })}
                className={FIELD}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="accent-[#0866F5]"
              />
              Đăng ngay (dùng để trả lời và gợi ý trong chat)
            </label>
            {formError && <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>}
            <DialogFooter className="gap-2 sm:gap-2">
              <button type="button" onClick={() => setEditing(null)} className={BUTTON_SECONDARY}>
                Hủy
              </button>
              <button type="submit" disabled={saving} className={BUTTON_PRIMARY}>
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Lưu
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleting !== null} onOpenChange={(value) => !value && setDeleting(null)}>
        <DialogContent className="max-w-md bg-white dark:bg-[#0A1730] border-[#E3ECF8] dark:border-[#1E3250]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">Xóa câu hỏi thường gặp</DialogTitle>
            <DialogDescription className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Xóa “{deleting?.question}”? Chat sẽ không dùng câu hỏi này để trả lời nữa. Thao tác không hoàn tác được.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <button type="button" onClick={() => setDeleting(null)} className={BUTTON_SECONDARY}>
              Hủy
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busyId === deleting?.id}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
            >
              Xóa
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
