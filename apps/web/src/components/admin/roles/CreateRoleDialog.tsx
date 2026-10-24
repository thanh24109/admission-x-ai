"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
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

interface CreateRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    name: string;
    code: string;
    description: string;
    status: "active" | "inactive";
  }) => Promise<void>;
}

export function CreateRoleDialog({
  open,
  onOpenChange,
  onSubmit,
}: CreateRoleDialogProps) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Auto-generate code slug from name if not manually modified
  const handleNameChange = (val: string) => {
    setName(val);
    if (!code || code === generateSlug(name)) {
      setCode(generateSlug(val));
    }
  };

  const generateSlug = (str: string) => {
    return str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .replace(/[^a-z0-9\s_]/g, "")
      .trim()
      .replace(/\s+/g, "_");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Vui lòng nhập tên vai trò");
      return;
    }
    if (!code.trim()) {
      setError("Vui lòng nhập mã vai trò");
      return;
    }

    try {
      setIsLoading(true);
      await onSubmit({
        name: name.trim(),
        code: code.trim().toLowerCase(),
        description: description.trim(),
        status,
      });
      // Reset form on success
      setName("");
      setCode("");
      setDescription("");
      setStatus("active");
      onOpenChange(false);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Có lỗi xảy ra khi tạo vai trò");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">
            Thêm vai trò mới
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Tạo vai trò mới và thiết lập quyền truy cập cho người dùng trong hệ thống.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {error && (
            <div className="p-3 text-xs rounded-lg bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800">
              {error}
            </div>
          )}

          {/* Tên vai trò */}
          <div className="space-y-1.5">
            <Label htmlFor="role-name" className="text-xs font-semibold">
              Tên vai trò <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="role-name"
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="VD: Cán bộ khảo thí"
              className="h-9 text-xs"
              required
            />
          </div>

          {/* Mã vai trò */}
          <div className="space-y-1.5">
            <Label htmlFor="role-code" className="text-xs font-semibold">
              Mã vai trò (Role Code) <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="role-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="VD: exam_officer"
              className="h-9 text-xs font-mono"
              required
            />
            <p className="text-[11px] text-slate-400">
              Định danh duy nhất dùng cho phân quyền hệ thống (chữ thường, gạch dưới).
            </p>
          </div>

          {/* Mô tả */}
          <div className="space-y-1.5">
            <Label htmlFor="role-desc" className="text-xs font-semibold">
              Mô tả vai trò
            </Label>
            <textarea
              id="role-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả phạm vi trách nhiệm và quyền hạn của vai trò này..."
              rows={3}
              className="w-full text-xs p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Trạng thái */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Trạng thái khởi tạo</Label>
            <div className="flex items-center gap-4 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="status"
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
                  name="status"
                  value="inactive"
                  checked={status === "inactive"}
                  onChange={() => setStatus("inactive")}
                  className="accent-[#0866D9]"
                />
                <span className="text-slate-700 dark:text-slate-300">
                  Tạm khóa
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
              {isLoading ? "Đang xử lý..." : "Tạo vai trò"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
