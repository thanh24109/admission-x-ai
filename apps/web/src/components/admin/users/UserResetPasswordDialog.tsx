"use client";

import React, { useState } from "react";
import { KeyRound } from "lucide-react";
import { AdminUser } from "@/types/user";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface UserResetPasswordDialogProps {
  user?: AdminUser;
  onOpenChange: (open: boolean) => void;
  /** Rejects on failure; the dialog then stays open and shows the error. */
  onConfirm: (user: AdminUser) => Promise<void>;
}

export function UserResetPasswordDialog({
  user,
  onOpenChange,
  onConfirm,
}: UserResetPasswordDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(user);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đặt lại được mật khẩu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) setError(null);
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <KeyRound className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
              Đặt lại mật khẩu tạm
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
            Cấp lại mật khẩu tạm cho{" "}
            <strong className="text-[#07164F] dark:text-white">{user.name}</strong>? Mật khẩu hiện
            tại hết hiệu lực, người dùng bị đăng xuất khỏi mọi thiết bị và phải đổi mật khẩu sau
            khi đăng nhập lại.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <p role="alert" className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-md px-3 py-2">
            {error}
          </p>
        )}

        <DialogFooter className="pt-3 gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 text-xs"
          >
            Hủy
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className="h-9 px-5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700"
          >
            {isSubmitting ? "Đang xử lý..." : "Đặt lại mật khẩu"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
