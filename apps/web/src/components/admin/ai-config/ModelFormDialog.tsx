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
import { AIModel, ProviderType } from "@/types/aiConfig";

interface ModelFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  modelToEdit?: AIModel | null;
  onSubmit: (data: Partial<AIModel>) => Promise<void>;
}

export function ModelFormDialog({
  open,
  onOpenChange,
  modelToEdit,
  onSubmit,
}: ModelFormDialogProps) {
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<ProviderType>("openai");
  const [modelId, setModelId] = useState("");
  const [description, setDescription] = useState("");
  const [maxOutputTokensLimit, setMaxOutputTokensLimit] = useState(4096);
  const [contextWindow, setContextWindow] = useState(128000);
  const [isActive, setIsActive] = useState(true);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (modelToEdit) {
      setName(modelToEdit.name);
      setProvider(modelToEdit.provider);
      setModelId(modelToEdit.modelId);
      setDescription(modelToEdit.description);
      setMaxOutputTokensLimit(modelToEdit.maxOutputTokensLimit);
      setContextWindow(modelToEdit.contextWindow);
      setIsActive(modelToEdit.isActive);
    } else {
      setName("");
      setProvider("openai");
      setModelId("");
      setDescription("");
      setMaxOutputTokensLimit(4096);
      setContextWindow(128000);
      setIsActive(true);
    }
    setErrors({});
  }, [modelToEdit, open]);

  const providerLabels: Record<ProviderType, string> = {
    openai: "OpenAI",
    google: "Google",
    meta: "Meta",
    anthropic: "Anthropic",
    mistral: "Mistral AI",
    other: "Tùy chỉnh",
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!name.trim()) newErrors.name = "Vui lòng nhập tên hiển thị mô hình";
    if (!modelId.trim()) newErrors.modelId = "Vui lòng nhập mã định danh Model ID";
    if (maxOutputTokensLimit <= 0) newErrors.maxTokens = "Max output tokens phải lớn hơn 0";
    if (contextWindow <= 0) newErrors.contextWindow = "Context window phải lớn hơn 0";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        name: name.trim(),
        provider,
        providerLabel: providerLabels[provider],
        modelId: modelId.trim(),
        description: description.trim(),
        maxOutputTokensLimit,
        contextWindow,
        isActive,
      });
      onOpenChange(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Đã xảy ra lỗi khi lưu mô hình";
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
            {modelToEdit ? "Chỉnh sửa mô hình AI" : "Thêm mô hình AI mới"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Khai báo thông số kỹ thuật và thiết lập tích hợp cho mô hình ngôn ngữ lớn (Mock Configuration).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-xs">
          {errors.form && (
            <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-xs">
              {errors.form}
            </div>
          )}

          {/* Row 1: Tên hiển thị & Provider */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Tên hiển thị <span className="text-rose-500">*</span>
              </Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: "" }));
                }}
                placeholder="VD: Claude 3.5 Sonnet"
                className="h-9 text-xs"
              />
              {errors.name && <p className="text-[11px] text-rose-500">{errors.name}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Nhà cung cấp (Provider) <span className="text-rose-500">*</span>
              </Label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as ProviderType)}
                className="w-full h-9 px-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
              >
                <option value="openai">OpenAI</option>
                <option value="google">Google</option>
                <option value="meta">Meta</option>
                <option value="anthropic">Anthropic</option>
                <option value="mistral">Mistral AI</option>
                <option value="other">Tùy chỉnh khác</option>
              </select>
            </div>
          </div>

          {/* Row 2: Model ID */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Model ID (Mã định danh API) <span className="text-rose-500">*</span>
            </Label>
            <Input
              value={modelId}
              onChange={(e) => {
                setModelId(e.target.value);
                if (errors.modelId) setErrors((prev) => ({ ...prev, modelId: "" }));
              }}
              placeholder="VD: claude-3-5-sonnet-20241022 hoặc gpt-4o-mini"
              className="h-9 text-xs font-mono"
            />
            {errors.modelId && <p className="text-[11px] text-rose-500">{errors.modelId}</p>}
          </div>

          {/* Row 3: Context Window & Max Output Limit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Context Window (tokens)
              </Label>
              <Input
                type="number"
                min="1000"
                step="1000"
                value={contextWindow}
                onChange={(e) => setContextWindow(parseInt(e.target.value, 10) || 0)}
                className="h-9 text-xs"
              />
              {errors.contextWindow && <p className="text-[11px] text-rose-500">{errors.contextWindow}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
                Max Output Tokens Limit
              </Label>
              <Input
                type="number"
                min="256"
                step="256"
                value={maxOutputTokensLimit}
                onChange={(e) => setMaxOutputTokensLimit(parseInt(e.target.value, 10) || 0)}
                className="h-9 text-xs"
              />
              {errors.maxTokens && <p className="text-[11px] text-rose-500">{errors.maxTokens}</p>}
            </div>
          </div>

          {/* Row 4: Mô tả */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-[#07164F] dark:text-slate-200">
              Mô tả ngắn
            </Label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tóm tắt đặc tính, thế mạnh của mô hình..."
              className="w-full p-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0866F5]"
            />
          </div>

          {/* Row 5: Kích hoạt */}
          <div className="p-3 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                Kích hoạt mô hình
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Cho phép hệ thống sử dụng mô hình này phục vụ truy vấn chatbot
              </span>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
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
              <span>{modelToEdit ? "Lưu thông tin" : "Tạo mô hình"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

