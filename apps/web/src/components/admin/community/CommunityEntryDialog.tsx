"use client";

import React, { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CONTENT_DATASETS } from "@/data/communityContentMock";
import {
  CONTENT_MAX,
  TITLE_MAX,
  toEntry,
  validateEntry,
  type CommunityEntry,
  type EntryDraft,
  type EntryErrors,
} from "@/lib/communityContent";
import { cn } from "@/lib/utils";
import { ERROR, FIELD, GHOST_BUTTON, LABEL, MUTED, PRIMARY_BUTTON, SELECT } from "./communityStyles";

interface Props {
  /** The entry to edit, or null to add one. */
  entry: CommunityEntry | null;
  entries: CommunityEntry[];
  onSave: (entry: CommunityEntry) => void;
  onClose: () => void;
}

/** Mounted only while open, so the form always starts from `entry`. */
export function CommunityEntryDialog({ entry, entries, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<EntryDraft>({
    title: entry?.title ?? "",
    content: entry?.content ?? "",
    dataset: entry?.dataset ?? CONTENT_DATASETS[0],
    tags: entry?.tags.join(", ") ?? "",
  });
  const [errors, setErrors] = useState<EntryErrors>({});

  const change = (patch: Partial<EntryDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors({});
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateEntry(draft, entries, entry?.id ?? null);
    if (Object.keys(found).length > 0) return setErrors(found);
    onSave(toEntry(draft, entry?.id ?? `tl-${Date.now()}`));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto border-[#E3ECF8] bg-white dark:border-[#253B5B] dark:bg-[#0B1930]">
        <DialogTitle className="text-base text-[#07164F] dark:text-white">
          {entry ? "Sửa tài liệu" : "Thêm tài liệu"}
        </DialogTitle>
        <DialogDescription className={cn("text-xs", MUTED)}>
          Nội dung ngắn gọn để bot dùng khi trả lời trong cộng đồng.
        </DialogDescription>
        <form onSubmit={save} noValidate className="space-y-4">
          <div>
            <label htmlFor="entry-title" className={LABEL}>
              Tiêu đề
            </label>
            <input
              id="entry-title"
              className={FIELD}
              maxLength={TITLE_MAX}
              value={draft.title}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "entry-title-error" : undefined}
              onChange={(event) => change({ title: event.target.value })}
            />
            {errors.title && (
              <p id="entry-title-error" role="alert" className={ERROR}>
                {errors.title}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="entry-content" className={LABEL}>
              Nội dung
            </label>
            <textarea
              id="entry-content"
              rows={6}
              className={cn(FIELD, "resize-y leading-relaxed")}
              maxLength={CONTENT_MAX}
              value={draft.content}
              aria-invalid={Boolean(errors.content)}
              aria-describedby={errors.content ? "entry-content-error" : undefined}
              onChange={(event) => change({ content: event.target.value })}
            />
            <div className="flex justify-between gap-3">
              {errors.content && (
                <p id="entry-content-error" role="alert" className={ERROR}>
                  {errors.content}
                </p>
              )}
              <p className={cn("ml-auto mt-1.5 text-xs", MUTED)}>
                {draft.content.length.toLocaleString("vi-VN")} /{" "}
                {CONTENT_MAX.toLocaleString("vi-VN")}
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="entry-dataset" className={LABEL}>
                Bộ dữ liệu
              </label>
              <select
                id="entry-dataset"
                className={cn(SELECT, "h-10 w-full")}
                value={draft.dataset}
                onChange={(event) => change({ dataset: event.target.value })}
              >
                {CONTENT_DATASETS.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="entry-tags" className={LABEL}>
                Thẻ (cách nhau bằng dấu phẩy)
              </label>
              <input
                id="entry-tags"
                className={FIELD}
                maxLength={200}
                placeholder="ôn thi, kế hoạch"
                value={draft.tags}
                onChange={(event) => change({ tags: event.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={GHOST_BUTTON} onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className={PRIMARY_BUTTON}>
              {entry ? "Lưu thay đổi" : "Thêm tài liệu"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
