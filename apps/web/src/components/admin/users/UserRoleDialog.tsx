"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AdminUser, RoleInfo, UserRoleType } from "@/types/user";
import { ROLE_LABELS } from "@/lib/adminUsers";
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

interface UserRoleDialogProps {
  user?: AdminUser;
  roles: RoleInfo[];
  onOpenChange: (open: boolean) => void;
  /** Rejects on failure; the dialog then stays open and shows the error. */
  onConfirm: (user: AdminUser, role: UserRoleType) => Promise<void>;
}

export function UserRoleDialog({ user, roles, onOpenChange, onConfirm }: UserRoleDialogProps) {
  const [role, setRole] = useState<UserRoleType>("student");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) setRole(user.role);
    setError(null);
  }, [user]);

  if (!user) return null;

  const target = roles.find((r) => r.role === role);
  const unchanged = role === user.role;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(user, role);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được vai trò.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 rounded-full bg-purple-100 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
              Đổi vai trò
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
            Tài khoản <strong className="text-[#07164F] dark:text-white">{user.name}</strong> đang
            là <strong className="text-[#07164F] dark:text-white">{ROLE_LABELS[user.role]}</strong>.
            Sau khi đổi, người dùng bị đăng xuất và cần đăng nhập lại để nhận quyền mới.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5 pt-1">
          <Label htmlFor="user-role-select" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
            Vai trò mới
          </Label>
          <select
            id="user-role-select"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRoleType)}
            className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
          >
            {(Object.keys(ROLE_LABELS) as UserRoleType[]).map((value) => (
              <option key={value} value={value}>
                {ROLE_LABELS[value]}
              </option>
            ))}
          </select>
          {target && (
            <p className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
              {target.description} ({target.permissions.length} quyền)
            </p>
          )}
        </div>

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
            disabled={isSubmitting || unchanged}
            onClick={handleConfirm}
            className="h-9 px-5 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white"
          >
            {isSubmitting ? "Đang lưu..." : "Xác nhận đổi vai trò"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
