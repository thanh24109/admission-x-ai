"use client";

/**
 * Blocks the app until a user signed in with an administrator-issued temporary password sets
 * their own (POST /api/v1/auth/change-password). The API flags such accounts with
 * must_change_password; see docs/admin-users.
 */

import React, { useEffect, useRef, useState } from "react";
import { KeyRound, LogOut } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const MIN_LENGTH = 8;

export function PasswordChangeGate() {
  const { user, changePassword, logout } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  const open = Boolean(user?.mustChangePassword);

  useEffect(() => {
    if (open) firstField.current?.focus();
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < MIN_LENGTH) {
      setError(`Mật khẩu mới phải có ít nhất ${MIN_LENGTH} ký tự.`);
      return;
    }
    if (next !== confirm) {
      setError("Xác nhận mật khẩu không khớp.");
      return;
    }
    if (next === current) {
      setError("Mật khẩu mới phải khác mật khẩu tạm.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không đổi được mật khẩu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-gate-title"
        aria-describedby="password-gate-description"
        className="w-full max-w-md rounded-xl bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] shadow-xl p-6"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2.5 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <KeyRound className="w-5 h-5" />
          </div>
          <h2 id="password-gate-title" className="text-base font-bold text-[#07164F] dark:text-white">
            Đổi mật khẩu để tiếp tục
          </h2>
        </div>
        <p id="password-gate-description" className="text-xs text-[#667DAA] dark:text-[#9CB1D3] leading-relaxed">
          Tài khoản <strong className="text-[#07164F] dark:text-white">{user?.email}</strong> đang
          dùng mật khẩu tạm do quản trị viên cấp. Hãy đặt mật khẩu của riêng bạn; các phiên đăng
          nhập khác sẽ bị đăng xuất.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3 mt-4 text-xs" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="gate-current" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Mật khẩu tạm
            </Label>
            <Input
              ref={firstField}
              id="gate-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gate-new" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Mật khẩu mới
            </Label>
            <Input
              id="gate-new"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              aria-describedby="gate-new-hint"
              className="h-9 text-xs"
            />
            <p id="gate-new-hint" className="text-[11px] text-[#667DAA] dark:text-[#9CB1D3]">
              Tối thiểu {MIN_LENGTH} ký tự, khác mật khẩu tạm.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gate-confirm" className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Nhập lại mật khẩu mới
            </Label>
            <Input
              id="gate-confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          {error && (
            <p role="alert" className="text-[11px] text-rose-600 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-md px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => logout()}
              className="h-9 px-3 text-xs text-[#667DAA] dark:text-[#9CB1D3]"
            >
              <LogOut className="w-3.5 h-3.5 mr-1.5" />
              Đăng xuất
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !current || !next || !confirm}
              className="h-9 px-5 text-xs font-semibold bg-[#0866F5] hover:bg-[#0756B5] text-white"
            >
              {isSubmitting ? "Đang lưu..." : "Đổi mật khẩu"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
