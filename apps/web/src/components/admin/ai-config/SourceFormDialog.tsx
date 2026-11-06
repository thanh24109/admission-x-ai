"use client";

import React, { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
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
import { KnowledgeSource, KnowledgeSourceType } from "@/types/aiConfig";

interface SourceFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: Partial<KnowledgeSource>) => Promise<void>;
  existingCount: number;
}

export function SourceFormDialog({
  open,
  onOpenChange,
  onSubmit,
  existingCount,
}: SourceFormDialogProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<KnowledgeSourceType>("rag");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState(existingCount + 1);
  const [isEnabled, setIsEnabled] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setName("");
    setType("rag");
    setDescription("");
    setPriority(existingCount + 1);
    setIsEnabled(true);
    setErrors({});
  }, [open, existingCount]);

  const typeLabels: Record<KnowledgeSourceType, string> = {
    rag: "Tài liệu RAG",
    cms: "Tin bài CMS",
    faq: "Thư viện FAQ",
    policy: "Chính sách & Quy định",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) newErrors.name = "Vui lòng nhập tên nguồn tri thức";
    if (priority <= 0) newErrors.priority = "Độ ưu tiên phải lớn hơn 0";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        name: name.trim(),
        type,
        typeLabel: typeLabels[type],
        description: description.trim(),
        priority,
        isEnabled,
        status: isEnabled ? "active" : "inactive",
      });
      onOpenChange(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Đã xảy ra lỗi khi tạo nguồn";
      setErrors({ form: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-6 bg-white dark:bg-[#0B1930] border-[#E3ECF8] dark:border-[#253B5B]">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
            Thêm nguồn tri thức tư vấn
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Khai báo kênh dữ liệu phục vụ tra cứu thông tin cho chatbot (Mock Data).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
          {errors.form && (
            <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs">
              {errors.form}
            </div>
          )}

          {/* Tên nguồn */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Tên nguồn tri thức <span className="text-rose-500">*</span>
            </Label>
            <Input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
              }}
              placeholder="VD: Cẩm nang sinh viên 2026"
              className="h-9 text-xs"
            />
            {errors.name && <p className="text-[11px] text-rose-500">{errors.name}</p>}
          </div>

          {/* Loại nguồn & Độ ưu tiên */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Loại nguồn
              </Label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as KnowledgeSourceType)}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="rag">Tài liệu RAG</option>
                <option value="cms">Nội dung CMS</option>
                <option value="faq">Câu hỏi FAQ</option>
                <option value="policy">Chính sách & Quy định</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Độ ưu tiên (Hạng)
              </Label>
              <Input
                type="number"
                min="1"
                max="20"
                value={priority}
                onChange={(e) => setPriority(parseInt(e.target.value, 10) || 1)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Mô tả */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Mô tả chi tiết
            </Label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả phạm vi văn bản, nội dung của nguồn tri thức..."
              className="w-full p-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
            />
          </div>

          {/* Kích hoạt */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                Kích hoạt sử dụng ngay
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Cho phép đưa nguồn này vào danh sách truy xuất RAG
              </span>
            </div>
            <input
              type="checkbox"
              checked={isEnabled}
              onChange={(e) => setIsEnabled(e.target.checked)}
              className="w-4 h-4 text-[#0866F5] rounded border-slate-300 focus:ring-[#0866F5]"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="text-xs border-slate-200 dark:border-slate-700"
            >
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSubmitting}
              className="text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white gap-1.5"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Thêm nguồn</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

