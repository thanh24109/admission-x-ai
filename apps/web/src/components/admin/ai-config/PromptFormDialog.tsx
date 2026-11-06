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
import { AIPrompt, PromptType } from "@/types/aiConfig";

interface PromptFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: Partial<AIPrompt>) => Promise<void>;
}

export function PromptFormDialog({
  open,
  onOpenChange,
  onSubmit,
}: PromptFormDialogProps) {
  const [name, setName] = useState("");
  const [type, setType] = useState<PromptType>("custom");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [isApplied, setIsApplied] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setName("");
    setType("custom");
    setDescription("");
    setContent(
      "Bạn là trợ lý AI tư vấn tuyển sinh và học vụ của Trường Đại học Điện lực (EPU).\n\nNhiệm vụ:\n- Trả lời thắc mắc của sinh viên dựa trên ngữ cảnh được cung cấp: {context}\n- Luôn cung cấp trích dẫn nguồn văn bản nếu có."
    );
    setIsApplied(true);
    setErrors({});
  }, [open]);

  const typeLabels: Record<PromptType, string> = {
    system: "Chỉ thị hệ thống",
    academic_qa: "Tư vấn học vụ",
    admissions: "Tuyển sinh",
    citation_format: "Định dạng trích dẫn",
    custom: "Mẫu tùy chỉnh",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) newErrors.name = "Vui lòng nhập tên prompt";
    if (!content.trim()) newErrors.content = "Nội dung prompt không được để trống";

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
        content: content.trim(),
        isApplied,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Đã xảy ra lỗi khi tạo prompt";
      setErrors({ form: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6 bg-white dark:bg-[#0B1930] border-[#E3ECF8] dark:border-[#253B5B]">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white">
            Tạo mẫu Prompt mới
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Xây dựng chỉ thị hành vi hoặc mẫu câu trả lời mới cho Trợ lý AI EPU.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
          {errors.form && (
            <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs">
              {errors.form}
            </div>
          )}

          {/* Row 1: Tên & Loại */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Tên prompt <span className="text-rose-500">*</span>
              </Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="VD: Prompt hỗ trợ tân sinh viên"
                className="h-9 text-xs"
              />
              {errors.name && <p className="text-[11px] text-rose-500">{errors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Phân loại prompt
              </Label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as PromptType)}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="custom">Mẫu tùy chỉnh</option>
                <option value="system">Chỉ thị hệ thống</option>
                <option value="academic_qa">Tư vấn học vụ</option>
                <option value="admissions">Tuyển sinh</option>
                <option value="citation_format">Định dạng trích dẫn</option>
              </select>
            </div>
          </div>

          {/* Row 2: Mô tả */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Mô tả ngắn
            </Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Sử dụng khi sinh viên hỏi về quy trình nhập học và ký túc xá"
              className="h-9 text-xs"
            />
          </div>

          {/* Row 3: Nội dung */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Nội dung prompt ban đầu <span className="text-rose-500">*</span>
            </Label>
            <textarea
              rows={5}
              value={content}
              onChange={(e) => {
                setContent(e.target.value);
                if (errors.content) setErrors((prev) => ({ ...prev, content: "" }));
              }}
              className="w-full p-3 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
            />
            {errors.content && <p className="text-[11px] text-rose-500">{errors.content}</p>}
          </div>

          {/* Áp dụng */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                Kích hoạt áp dụng
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Cho phép hệ thống sử dụng prompt này trong pipeline RAG
              </span>
            </div>
            <input
              type="checkbox"
              checked={isApplied}
              onChange={(e) => setIsApplied(e.target.checked)}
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
              <span>Tạo prompt</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

