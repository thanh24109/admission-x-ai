"use client";

import React, { useState } from "react";
import { Trash2 } from "lucide-react";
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

interface UserDeleteDialogProps {
  user?: AdminUser;
  onOpenChange: (open: boolean) => void;
  /** Rejects on failure; the dialog then stays open and shows the error. */
  onConfirm: (user: AdminUser) => Promise<void>;
}

export function UserDeleteDialog({ user, onOpenChange, onConfirm }: UserDeleteDialogProps) {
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
      setError(err instanceof Error ? err.message : "Không xóa được tài khoản.");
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
            <div className="p-2.5 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <Trash2 className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
              Xóa tài khoản
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
            Xóa tài khoản{" "}
            <strong className="text-[#07164F] dark:text-white">
              {user.name} ({user.email})
            </strong>
            ? Tài khoản bị ẩn khỏi danh sách và đăng xuất khỏi mọi thiết bị. Nhật ký hoạt động
            vẫn được lưu; email và mã định danh không dùng lại được cho tài khoản mới.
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
            className="h-9 px-5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700"
          >
            {isSubmitting ? "Đang xóa..." : "Xóa tài khoản"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
