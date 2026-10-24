"use client";

import React, { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { TemporaryPasswordResult } from "@/types/user";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface UserCredentialsDialogProps {
  /** Account and temporary password to hand over; null closes the dialog. */
  credentials: (TemporaryPasswordResult & { reason: "created" | "reset" }) | null;
  onClose: () => void;
}

/** Shows the sign-in details an administrator hands over after creating or resetting an account. */
export function UserCredentialsDialog({ credentials, onClose }: UserCredentialsDialogProps) {
  const [copied, setCopied] = useState<string | null>(null);

  if (!credentials) return null;
  const { user, temporaryPassword, reason } = credentials;

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  };

  const handover = `Tài khoản: ${user.email}\nMật khẩu tạm: ${temporaryPassword}\nVui lòng đổi mật khẩu sau khi đăng nhập.`;

  const row = (key: string, label: string, value: string) => (
    <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#F8FAFC] dark:bg-[#071326] border border-[#E3ECF8] dark:border-[#253B5B]">
      <div className="min-w-0">
        <div className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">{label}</div>
        <div className="font-mono text-sm font-semibold text-[#07164F] dark:text-white truncate">
          {value}
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => copy(key, value)}
        aria-label={`Sao chép ${label.toLowerCase()}`}
        className="h-8 w-8 shrink-0 text-[#0866F5]"
      >
        {copied === key ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      </Button>
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
              {reason === "created" ? "Tài khoản đã được tạo" : "Đã đặt lại mật khẩu"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
            Bàn giao thông tin dưới đây cho <strong className="text-[#07164F] dark:text-white">{user.name}</strong>.
            Người dùng đăng nhập bằng email và mật khẩu tạm, sau đó đổi mật khẩu.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 pt-1">
          {row("email", "Email đăng nhập", user.email)}
          {row("password", "Mật khẩu tạm", temporaryPassword)}
        </div>

        <DialogFooter className="pt-3 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => copy("all", handover)}
            className="h-9 px-4 text-xs"
          >
            {copied === "all" ? "Đã sao chép" : "Sao chép thông tin bàn giao"}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onClose}
            className="h-9 px-5 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white"
          >
            Hoàn tất
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
