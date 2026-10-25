"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ShieldCheck } from "lucide-react";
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
import { Label } from "@/components/ui/label";

interface UserStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: AdminUser;
  /** Locks an active account, unlocks a locked/suspended one; rejects on failure. */
  onConfirm: (user: AdminUser, reason?: string) => Promise<void>;
}

const REASON_MAX = 500;

export function UserStatusDialog({
  open,
  onOpenChange,
  user,
  onConfirm,
}: UserStatusDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
    }
  }, [open, user?.id]);

  if (!user) return null;

  const isLocking = user.status === "active";

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(user, isLocking ? reason.trim() || undefined : undefined);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái tài khoản.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div
              className={`p-2.5 rounded-full ${
                isLocking
                  ? "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                  : "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
              }`}
            >
              {isLocking ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
              {isLocking ? "Xác nhận khóa tài khoản" : "Xác nhận mở khóa tài khoản"}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
            {isLocking ? (
              <>
                Khóa tài khoản{" "}
                <strong className="text-[#07164F] dark:text-white">
                  {user.name}
                  {user.code ? ` (${user.code})` : ""}
                </strong>
                ? Người dùng bị đăng xuất khỏi mọi thiết bị ngay lập tức và không thể đăng nhập
                cho đến khi được mở khóa.
              </>
            ) : (
              <>
                Mở lại quyền truy cập cho tài khoản{" "}
                <strong className="text-[#07164F] dark:text-white">
                  {user.name}
                  {user.code ? ` (${user.code})` : ""}
                </strong>
                {user.status === "suspended" ? " (đang tạm khóa)" : ""}. Người dùng có thể đăng
                nhập bình thường sau khi mở khóa.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {isLocking && (
          <div className="space-y-1.5 pt-2">
            <Label htmlFor="user-lock-reason" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Lý do khóa tài khoản (tùy chọn)
            </Label>
            <textarea
              id="user-lock-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={REASON_MAX}
              rows={3}
              placeholder="VD: Vi phạm quy chế, chuyển trường..."
              className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5] resize-none"
            />
            <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] text-right">
              {reason.length}/{REASON_MAX} · Lý do được ghi vào nhật ký hoạt động
            </p>
          </div>
        )}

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
            className={`h-9 px-5 text-xs font-semibold text-white ${
              isLocking
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {isSubmitting
              ? "Đang xử lý..."
              : isLocking
              ? "Xác nhận khóa"
              : "Xác nhận mở khóa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
