"use client";

import React, { useState, useEffect } from "react";
import { Role } from "@/types/role";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

interface EditRoleDialogProps {
  role: Role | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (
    id: string,
    data: {
      name: string;
      description: string;
      status: "active" | "inactive";
    }
  ) => Promise<void>;
}

export function EditRoleDialog({
  role,
  open,
  onOpenChange,
  onSubmit,
}: EditRoleDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDescription(role.description);
      setStatus(role.status);
      setError(null);
    }
  }, [role, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) return;

    if (!name.trim()) {
      setError("Vui lòng nhập tên vai trò");
      return;
    }

    try {
      setIsLoading(true);
      await onSubmit(role.id, {
        name: name.trim(),
        description: description.trim(),
        status,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Có lỗi xảy ra khi cập nhật vai trò");
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!role) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
            Chỉnh sửa vai trò
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Cập nhật tên, mô tả và trạng thái hoạt động của vai trò.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {error && (
            <div className="p-3 text-xs rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800">
              {error}
            </div>
          )}

          {/* Mã vai trò (Readonly) */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-500">
              Mã vai trò (Không thể sửa)
            </Label>
            <Input
              value={role.code}
              disabled
              className="h-9 text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-not-allowed"
            />
          </div>

          {/* Tên vai trò */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-role-name" className="text-xs font-semibold">
              Tên vai trò <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="edit-role-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 text-xs"
              required
            />
          </div>

          {/* Mô tả */}
          <div className="space-y-1.5">
            <Label htmlFor="edit-role-desc" className="text-xs font-semibold">
              Mô tả vai trò
            </Label>
            <textarea
              id="edit-role-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full text-xs p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Trạng thái */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Trạng thái hoạt động</Label>
            <div className="flex items-center gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="edit-status"
                  value="active"
                  checked={status === "active"}
                  onChange={() => setStatus("active")}
                  className="accent-[#0866D9]"
                />
                <span className="text-slate-700 dark:text-slate-300">
                  Đang hoạt động
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="edit-status"
                  value="inactive"
                  checked={status === "inactive"}
                  onChange={() => setStatus("inactive")}
                  className="accent-[#0866D9]"
                />
                <span className="text-slate-700 dark:text-slate-300">
                  Đã tạm khóa
                </span>
              </label>
            </div>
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
              type="submit"
              disabled={isLoading}
              className="h-9 text-xs bg-[#0866D9] hover:bg-[#0756b8] text-white"
            >
              {isLoading ? "Đang lưu..." : "Lưu thay đổi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
