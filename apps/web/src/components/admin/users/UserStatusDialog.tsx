"use client";

import React, { useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface UserStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: AdminUser;
  onConfirm: (user: AdminUser, reason?: string) => Promise<void>;
}

export function UserStatusDialog({
  open,
  onOpenChange,
  user,
  onConfirm,
}: UserStatusDialogProps) {
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!user) return null;

  const isLocking = user.status !== "locked";

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm(user, reason.trim() || undefined);
      setReason("");
      onOpenChange(false);
    } catch {
      // The page shows the API error.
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
                Bạn có chắc chắn muốn khóa tài khoản{" "}
                <strong className="text-[#07164F] dark:text-white">
                  {user.name} ({user.code})
                </strong>
                ? Người dùng có thể không tiếp tục truy cập được hệ thống hỏi đáp và cổng thông tin học vụ.
              </>
            ) : (
              <>
                Xác nhận mở lại quyền truy cập cho tài khoản{" "}
                <strong className="text-[#07164F] dark:text-white">
                  {user.name} ({user.code})
                </strong>
                . Người dùng có thể đăng nhập bình thường sau khi mở khóa.
              </>
            )}
          </DialogDescription>
        </DialogHeader>

        {isLocking && (
          <div className="space-y-1.5 pt-2">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Lý do khóa tài khoản (tùy chọn)
            </Label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Vi phạm quy chế thi cử, chuyển trường..."
              className="h-9 text-xs"
            />
          </div>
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
