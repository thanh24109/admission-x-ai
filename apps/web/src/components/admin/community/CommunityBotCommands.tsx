"use client";

import React, { useState } from "react";
import { AlertCircle, Plus, Save, Trash2 } from "lucide-react";
import { DeleteConfirmDialog } from "@/components/admin/ai-config/DeleteConfirmDialog";
import { BOT_COMMANDS } from "@/data/communityBotCommandsMock";
import {
  ANSWER_MAX,
  BOT_PLATFORMS,
  DESCRIPTION_MAX,
  applyDraft,
  isChanged,
  newCommand,
  toDraft,
  usesDefault,
  validateDraft,
  type BotCommandDraft,
  type DraftErrors,
} from "@/lib/communityBotCommands";
import { cn } from "@/lib/utils";
import { CommunityCommandDialog } from "./CommunityCommandDialog";
import {
  CARD,
  CARD_TITLE,
  ERROR,
  FIELD,
  GHOST_BUTTON,
  LABEL,
  MUTED,
  PRIMARY_BUTTON,
} from "./communityStyles";

const TEXT = "text-[#07164F] dark:text-white";
const TAB =
  "inline-flex h-9 items-center gap-2 rounded-lg border px-3.5 font-mono text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0866F5]";
const TAB_ON =
  "border-[#0866F5] bg-[#F0F5FD] text-[#0757D1] dark:border-[#238BFF] dark:bg-[#142640] dark:text-[#5AA9FF]";
const TAB_OFF =
  "border-[#E3ECF8] text-[#07164F] hover:bg-[#F0F5FD] dark:border-[#253B5B] dark:text-[#F1F6FF] dark:hover:bg-[#142640]";

export function CommunityBotCommands() {
  // Changes live in this page only: the bot does not read these commands yet.
  const [commands, setCommands] = useState(BOT_COMMANDS);
  const [activeName, setActiveName] = useState(BOT_COMMANDS[0].name);
  /** Unsaved text per command, so switching commands never loses it. */
  const [drafts, setDrafts] = useState<Record<string, BotCommandDraft>>({});
  const [errors, setErrors] = useState<DraftErrors>({});
  const [status, setStatus] = useState("");
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const active = commands.find((command) => command.name === activeName) ?? commands[0];
  const draft = drafts[active.name] ?? toDraft(active);
  const changed = isChanged(active, draft);

  const open = (name: string) => {
    setActiveName(name);
    setErrors({});
    setStatus("");
  };

  const change = (patch: Partial<BotCommandDraft>) => {
    setDrafts({ ...drafts, [active.name]: { ...draft, ...patch } });
    setErrors({});
    setStatus("");
  };

  const dropDraft = () => {
    const rest = { ...drafts };
    delete rest[active.name];
    setDrafts(rest);
    setErrors({});
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateDraft(draft);
    if (Object.keys(found).length > 0) return setErrors(found);
    setCommands(commands.map((item) => (item === active ? applyDraft(item, draft) : item)));
    dropDraft();
    setStatus(`Đã lưu nội dung /${active.name}.`);
  };

  const add = (name: string) => {
    const command = newCommand(name);
    setCommands([...commands, command]);
    setAdding(false);
    open(command.name);
  };

  const remove = () => {
    const rest = commands.filter((item) => item !== active);
    setCommands(rest);
    dropDraft();
    setDeleting(false);
    open(rest[0].name);
    setStatus(`Đã xóa lệnh /${active.name}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className={cn("text-2xl font-bold tracking-tight", TEXT)}>Lệnh bot</h1>
          <p className={cn("mt-1 text-sm", MUTED)}>
            Soạn câu trả lời khi thành viên gõ lệnh trong các kênh cộng đồng.
          </p>
        </div>
        <span className="shrink-0 self-start whitespace-nowrap rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-400 sm:self-center">
          Dữ liệu mẫu
        </span>
      </div>

      <section className={CARD}>
        <h2 className={CARD_TITLE}>Nội dung lệnh bot</h2>

        <div className="mt-4 flex flex-wrap gap-2">
          {commands.map((command) => (
            <button
              key={command.name}
              type="button"
              aria-pressed={command === active}
              className={cn(TAB, command === active ? TAB_ON : TAB_OFF)}
              onClick={() => open(command.name)}
            >
              /{command.name}
              {usesDefault(command) && (
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Chưa có nội dung thật">
                  <span className="sr-only">Chưa có nội dung thật</span>
                </span>
              )}
            </button>
          ))}
          <button
            type="button"
            className={cn(GHOST_BUTTON, "border-dashed px-3.5")}
            onClick={() => setAdding(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm lệnh
          </button>
        </div>

        <form onSubmit={save} noValidate className="mt-5 space-y-5">
          <p className={cn("text-sm", MUTED)}>
            Thành viên gõ{" "}
            <code className={cn("break-all font-mono font-semibold", TEXT)}>/{active.name}</code> sẽ
            nhận đúng nội dung dưới đây.
          </p>

          {usesDefault(active) && (
            <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                Lệnh này chưa có nội dung thật. Thành viên đang nhận câu mặc định “
                {active.defaultContent}”
              </span>
            </p>
          )}

          <div>
            <label htmlFor="command-description" className={LABEL}>
              Mô tả ngắn (hiện trong /help cho thành viên)
            </label>
            <input
              id="command-description"
              className={FIELD}
              maxLength={DESCRIPTION_MAX}
              placeholder="Lệnh này dùng để làm gì?"
              value={draft.description}
              onChange={(event) => change({ description: event.target.value })}
            />
          </div>

          <div>
            <label htmlFor="command-content" className={LABEL}>
              Nội dung bot trả lời
            </label>
            <textarea
              id="command-content"
              rows={7}
              className={cn(FIELD, "resize-y leading-relaxed")}
              maxLength={ANSWER_MAX}
              value={draft.content}
              aria-invalid={Boolean(errors.content)}
              aria-describedby={errors.content ? "command-content-error" : undefined}
              onChange={(event) => change({ content: event.target.value })}
            />
            <div className="flex justify-between gap-3">
              {errors.content && (
                <p id="command-content-error" role="alert" className={ERROR}>
                  {errors.content}
                </p>
              )}
              <p className={cn("ml-auto mt-1.5 text-xs", MUTED)}>
                {draft.content.length.toLocaleString("vi-VN")} /{" "}
                {ANSWER_MAX.toLocaleString("vi-VN")}
              </p>
            </div>
          </div>

          <fieldset>
            <legend className={LABEL}>Hoạt động trên</legend>
            <div className="flex flex-wrap gap-2">
              {BOT_PLATFORMS.map(({ id, label }) => (
                <label key={id} className={cn(GHOST_BUTTON, "cursor-pointer gap-2 px-3.5")}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#0866F5]"
                    checked={draft.platforms.includes(id)}
                    onChange={(event) =>
                      change({
                        platforms: event.target.checked
                          ? [...draft.platforms, id]
                          : draft.platforms.filter((item) => item !== id),
                      })
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
            {errors.platforms && (
              <p role="alert" className={ERROR}>
                {errors.platforms}
              </p>
            )}
          </fieldset>

          <div className="flex flex-wrap items-center gap-3 border-t border-[#E3ECF8] pt-4 dark:border-[#253B5B]">
            <button type="submit" className={PRIMARY_BUTTON} disabled={!changed}>
              <Save className="h-3.5 w-3.5" />
              Lưu nội dung
            </button>
            {changed && (
              <button type="button" className={GHOST_BUTTON} onClick={dropDraft}>
                Hoàn tác
              </button>
            )}
            <p role="status" className={cn("text-xs", MUTED)}>
              {status ||
                (changed
                  ? "Có thay đổi chưa lưu"
                  : active.updated
                    ? `Cập nhật lần cuối ${active.updated}`
                    : "Chưa cập nhật lần nào")}
            </p>
            {!active.builtIn && (
              <button
                type="button"
                className={cn(GHOST_BUTTON, "ml-auto")}
                onClick={() => setDeleting(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Xóa lệnh
              </button>
            )}
          </div>
        </form>
      </section>

      {adding && (
        <CommunityCommandDialog commands={commands} onAdd={add} onClose={() => setAdding(false)} />
      )}

      <DeleteConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title="Xóa lệnh bot?"
        description="Thành viên gõ lệnh này sẽ không còn nhận được câu trả lời."
        itemTitle={`/${active.name}`}
        onConfirm={remove}
      />
    </div>
  );
}
