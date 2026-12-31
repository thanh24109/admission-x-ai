"use client";

import React, { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { nameError, type BotCommand } from "@/lib/communityBotCommands";
import { cn } from "@/lib/utils";
import { ERROR, FIELD, GHOST_BUTTON, LABEL, MUTED, PRIMARY_BUTTON } from "./communityStyles";

interface Props {
  commands: BotCommand[];
  onAdd: (name: string) => void;
  onClose: () => void;
}

/** Asks for the new command's name; its answer is written on the page. */
export function CommunityCommandDialog({ commands, onAdd, onClose }: Props) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const found = nameError(name, commands);
    if (found) return setError(found);
    onAdd(name);
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md border-[#E3ECF8] bg-white dark:border-[#253B5B] dark:bg-[#0B1930]">
        <DialogTitle className="text-base text-[#07164F] dark:text-white">Thêm lệnh</DialogTitle>
        <DialogDescription className={cn("text-xs", MUTED)}>
          Đặt tên lệnh trước, sau đó soạn nội dung trả lời.
        </DialogDescription>
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <label htmlFor="command-name" className={LABEL}>
              Tên lệnh
            </label>
            <input
              id="command-name"
              className={cn(FIELD, "font-mono")}
              placeholder="/lich_thi"
              autoComplete="off"
              value={name}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "command-name-error" : undefined}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
            />
            {error && (
              <p id="command-name-error" role="alert" className={ERROR}>
                {error}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className={GHOST_BUTTON} onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className={PRIMARY_BUTTON}>
              Thêm lệnh
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
