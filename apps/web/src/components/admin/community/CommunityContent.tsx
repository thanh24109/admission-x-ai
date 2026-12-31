"use client";

import React, { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { DeleteConfirmDialog } from "@/components/admin/ai-config/DeleteConfirmDialog";
import { COMMUNITY_ENTRIES, CONTENT_DATASETS } from "@/data/communityContentMock";
import { filterEntries, type CommunityEntry } from "@/lib/communityContent";
import { cn } from "@/lib/utils";
import { CommunityEntryDialog } from "./CommunityEntryDialog";
import {
  CARD,
  CARD_TITLE,
  DANGER_BUTTON,
  GHOST_BUTTON,
  MUTED,
  PRIMARY_BUTTON,
  SELECT,
} from "./communityStyles";

const TEXT = "text-[#07164F] dark:text-white";
const CHECKBOX = "h-4 w-4 shrink-0 accent-[#0866F5]";

export function CommunityContent() {
  // Changes live in this page only: there is no API for these entries yet.
  const [entries, setEntries] = useState(COMMUNITY_ENTRIES);
  const [query, setQuery] = useState("");
  const [dataset, setDataset] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<CommunityEntry | "new" | null>(null);
  const [deleting, setDeleting] = useState<CommunityEntry[]>([]);
  const [status, setStatus] = useState("");

  const visible = useMemo(() => filterEntries(entries, query, dataset), [entries, query, dataset]);
  // Only what is on screen can be selected, so a filter never hides entries about to be deleted.
  const chosen = visible.filter((entry) => selected.has(entry.id));
  const allChosen = visible.length > 0 && chosen.length === visible.length;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const save = (entry: CommunityEntry) => {
    const exists = entries.some((item) => item.id === entry.id);
    setEntries(
      exists ? entries.map((item) => (item.id === entry.id ? entry : item)) : [entry, ...entries]
    );
    if (!exists) {
      // Show the new entry even when a filter would hide it.
      setQuery("");
      setDataset("");
    }
    setStatus(exists ? `Đã lưu “${entry.title}”.` : `Đã thêm “${entry.title}”.`);
    setEditing(null);
  };

  const confirmDelete = () => {
    const ids = new Set(deleting.map((entry) => entry.id));
    setEntries(entries.filter((entry) => !ids.has(entry.id)));
    setSelected(new Set([...selected].filter((id) => !ids.has(id))));
    setStatus(`Đã xóa ${ids.size} tài liệu.`);
    setDeleting([]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className={cn("text-2xl font-bold tracking-tight", TEXT)}>Quản lý nội dung</h1>
          <p className={cn("mt-1 text-sm", MUTED)}>
            Kiến thức ngắn để bot trả lời thành viên trong các kênh cộng đồng.
          </p>
        </div>
        <span className="shrink-0 self-start whitespace-nowrap rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 sm:self-center">
          Dữ liệu mẫu
        </span>
      </div>

      <section className={CARD}>
        <div className="flex items-center justify-between gap-3">
          <h2 className={CARD_TITLE}>Tài liệu tri thức (RAG)</h2>
          <button type="button" className={PRIMARY_BUTTON} onClick={() => setEditing("new")}>
            <Plus className="h-4 w-4" />
            Thêm tài liệu
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className={cn("absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2", MUTED)}
              aria-hidden
            />
            <input
              type="search"
              aria-label="Tìm tài liệu"
              placeholder="Tìm theo tiêu đề, nội dung, thẻ..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-10 w-full rounded-lg border border-[#E3ECF8] bg-white pl-9 pr-3 text-sm text-[#07164F] outline-none placeholder:text-[#667DAA] focus-visible:ring-2 focus-visible:ring-[#0866F5] dark:border-[#253B5B] dark:bg-[#0B1930] dark:text-[#F1F6FF] dark:placeholder:text-[#9CB1D3]"
            />
          </div>
          <select
            aria-label="Bộ dữ liệu"
            className={cn(SELECT, "h-10")}
            value={dataset}
            onChange={(event) => setDataset(event.target.value)}
          >
            <option value="">Mọi bộ dữ liệu</option>
            {CONTENT_DATASETS.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2">
          <label className={cn("flex items-center gap-2.5 pl-4 text-xs", MUTED)}>
            <input
              type="checkbox"
              className={CHECKBOX}
              checked={allChosen}
              disabled={visible.length === 0}
              ref={(input) => {
                if (input) input.indeterminate = chosen.length > 0 && !allChosen;
              }}
              onChange={() =>
                setSelected(allChosen ? new Set() : new Set(visible.map((entry) => entry.id)))
              }
            />
            Chọn tất cả ({visible.length})
          </label>
          {chosen.length > 0 && (
            <button type="button" className={DANGER_BUTTON} onClick={() => setDeleting(chosen)}>
              <Trash2 className="h-3.5 w-3.5" />
              Xóa {chosen.length} mục đã chọn
            </button>
          )}
          <p role="status" className={cn("ml-auto text-xs", MUTED)}>
            {status}
          </p>
        </div>

        {visible.length === 0 ? (
          <div className="py-14 text-center">
            <p className={cn("text-sm font-semibold", TEXT)}>
              {entries.length === 0 ? "Chưa có tài liệu nào" : "Không tìm thấy tài liệu phù hợp"}
            </p>
            <p className={cn("mt-1 text-xs", MUTED)}>
              {entries.length === 0
                ? "Bấm “Thêm tài liệu” để tạo tài liệu đầu tiên."
                : "Thử từ khóa khác hoặc chọn mọi bộ dữ liệu."}
            </p>
          </div>
        ) : (
          <ul className="mt-2 space-y-3">
            {visible.map((entry) => (
              <li
                key={entry.id}
                className={cn(
                  "flex gap-3 rounded-xl border p-4 transition-colors",
                  selected.has(entry.id)
                    ? "border-[#0866F5] bg-[#F4F9FF] dark:border-[#238BFF] dark:bg-[#142640]"
                    : "border-[#E3ECF8] dark:border-[#253B5B]"
                )}
              >
                <input
                  type="checkbox"
                  aria-label={`Chọn ${entry.title}`}
                  className={cn(CHECKBOX, "mt-0.5")}
                  checked={selected.has(entry.id)}
                  onChange={() => toggle(entry.id)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <h3 className={cn("min-w-0 break-words text-sm font-bold", TEXT)}>
                      {entry.title}
                    </h3>
                    <span className={cn("text-xs", MUTED)}>{entry.dataset}</span>
                  </div>
                  <p
                    className={cn(
                      "mt-1.5 max-w-[95ch] whitespace-pre-line break-words text-sm leading-relaxed",
                      MUTED
                    )}
                  >
                    {entry.content}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {entry.tags.length === 0 ? (
                        <span className={cn("text-xs", MUTED)}>Chưa có thẻ</span>
                      ) : (
                        entry.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md bg-[#F0F5FD] px-2 py-0.5 text-[11px] font-medium text-[#0757D1] dark:bg-blue-950/60 dark:text-[#5AA9FF]"
                          >
                            {tag}
                          </span>
                        ))
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        aria-label={`Sửa ${entry.title}`}
                        className={cn(GHOST_BUTTON, "h-8 px-3")}
                        onClick={() => setEditing(entry)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        aria-label={`Xóa ${entry.title}`}
                        className={cn(GHOST_BUTTON, "h-8 px-3")}
                        onClick={() => setDeleting([entry])}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editing && (
        <CommunityEntryDialog
          entry={editing === "new" ? null : editing}
          entries={entries}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}

      <DeleteConfirmDialog
        open={deleting.length > 0}
        onOpenChange={(open) => !open && setDeleting([])}
        title={`Xóa ${deleting.length} tài liệu?`}
        description="Tài liệu sẽ bị xóa khỏi kho nội dung cộng đồng."
        itemTitle={deleting.length === 1 ? deleting[0].title : undefined}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
