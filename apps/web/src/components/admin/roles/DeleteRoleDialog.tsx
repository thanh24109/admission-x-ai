"use client";

import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Role } from "@/types/role";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface DeleteRoleDialogProps {
  role: Role | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (id: string) => Promise<void>;
}

export function DeleteRoleDialog({
  role,
  open,
  onOpenChange,
  onConfirm,
}: DeleteRoleDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!role) return null;

  const cannotDelete = role.isSystem || role.userCount > 0;

  const handleDelete = async () => {
    try {
      setIsLoading(true);
      setError(null);
      await onConfirm(role.id);
      onOpenChange(false);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Có lỗi xảy ra khi xóa vai trò");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-950/50 flex items-center justify-center text-rose-600 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 dark:text-white">
                Xác nhận xóa vai trò
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Hành động này sẽ xóa vĩnh viễn vai trò khỏi hệ thống.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="py-3 space-y-3 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">Tên vai trò:</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {role.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Mã vai trò:</span>
              <span className="font-mono text-slate-700 dark:text-slate-300">
                {role.code}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Số người dùng gán vai trò:</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {role.userCount} người dùng
              </span>
            </div>
          </div>

          {cannotDelete ? (
            <div className="p-3 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900 text-xs">
              {role.isSystem
                ? "Đây là vai trò hệ thống mặc định của EPU, không được phép xóa."
                : `Vai trò này hiện đang có ${role.userCount} người dùng. Bạn phải chuyển vai trò của họ trước khi xóa.`}
            </div>
          ) : (
            <p className="text-slate-600 dark:text-slate-300">
              Bạn có chắc chắn muốn xóa vai trò <strong>&quot;{role.name}&quot;</strong>?
              Dữ liệu phân quyền của vai trò này sẽ bị thu hồi hoàn toàn.
            </p>
          )}
        </div>

        <DialogFooter className="pt-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="h-9 text-xs"
          >
            Hủy
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={handleDelete}
            disabled={isLoading || cannotDelete}
            className="h-9 text-xs bg-rose-600 hover:bg-rose-700 text-white"
          >
            {isLoading ? "Đang xóa..." : "Xác nhận xóa"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
