"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ChevronRight, Sparkles, Plus, History, Loader2 } from "lucide-react";
import { AIPrompt, PromptVersion } from "@/types/aiConfig";
import { aiConfigService } from "@/services/aiConfigService";
import { ToastProvider, useToast } from "./Toast";
import { AiConfigTabsNav } from "./AiConfigTabsNav";
import { PromptList } from "./PromptList";
import { PromptEditor } from "./PromptEditor";
import { PromptVersionDrawer } from "./PromptVersionDrawer";
import { PromptTestPanel } from "./PromptTestPanel";
import { PromptFormDialog } from "./PromptFormDialog";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";
import { Button } from "@/components/ui/button";

function PromptConfigContent() {
  const { toast } = useToast();
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [selectedPrompt, setSelectedPrompt] = useState<AIPrompt | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Modals & Drawers
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isVersionDrawerOpen, setIsVersionDrawerOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [promptToDelete, setPromptToDelete] = useState<AIPrompt | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const list = await aiConfigService.getPrompts();
      setPrompts(list);
      if (list.length > 0) {
        setSelectedPrompt((prev) => {
          if (prev) {
            const found = list.find((p) => p.id === prev.id);
            return found || list[0];
          }
          const defaultPrompt = list.find((p) => p.isDefault) || list[0];
          return defaultPrompt;
        });
      }
    } catch {
      toast({
        title: "Lỗi tải dữ liệu",
        description: "Không thể nạp danh sách prompt.",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Save prompt changes
  const handleSavePrompt = async (
    promptId: string,
    content: string,
    isApplied: boolean
  ) => {
    try {
      setIsSaving(true);
      const updated = await aiConfigService.updatePrompt(promptId, {
        content,
        isApplied,
      });
      await loadData();
      setSelectedPrompt(updated);
      toast({
        title: "Lưu prompt thành công",
        description: `Đã cập nhật nội dung cho "${updated.name}" và tạo phiên bản mới trong lịch sử.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi lưu prompt.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Reset prompt to default
  const handleResetPrompt = (prompt: AIPrompt) => {
    toast({
      title: "Đã khôi phục nội dung gốc",
      description: `Đã đưa nội dung của "${prompt.name}" về thiết lập ban đầu. Hãy bấm "Lưu thay đổi" để áp dụng.`,
      type: "info",
    });
  };

  // Clone prompt
  const handleClonePrompt = async (prompt: AIPrompt) => {
    try {
      const cloned = await aiConfigService.clonePrompt(prompt.id);
      await loadData();
      setSelectedPrompt(cloned);
      toast({
        title: "Nhân bản prompt thành công",
        description: `Đã tạo bản sao "${cloned.name}".`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi nhân bản prompt.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  // Set default prompt
  const handleSetDefault = async (prompt: AIPrompt) => {
    try {
      const updated = await aiConfigService.setDefaultPrompt(prompt.id);
      await loadData();
      setSelectedPrompt(updated);
      toast({
        title: "Đã đặt làm prompt mặc định",
        description: `"${updated.name}" hiện là prompt hệ thống mặc định của chatbot EPU.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi đặt mặc định.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  // Delete prompt
  const handleConfirmDelete = async () => {
    if (!promptToDelete) return;
    try {
      const res = await aiConfigService.deletePrompt(promptToDelete.id);
      if (!res.success) {
        toast({
          title: "Không thể xóa",
          description: res.message || "Không thể xóa prompt này.",
          type: "error",
        });
        setIsDeleteOpen(false);
        return;
      }

      toast({
        title: "Đã xóa prompt",
        description: `Đã xóa prompt "${promptToDelete.name}".`,
        type: "success",
      });
      setIsDeleteOpen(false);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi xóa prompt.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  // Restore previous version
  const handleRestoreVersion = async (version: PromptVersion) => {
    if (!selectedPrompt) return;
    try {
      const restored = await aiConfigService.restorePromptVersion(
        selectedPrompt.id,
        version.id
      );
      await loadData();
      setSelectedPrompt(restored);
      toast({
        title: "Khôi phục phiên bản thành công",
        description: `Đã khôi phục nội dung về phiên bản ${version.version}.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khôi phục phiên bản.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  // Create prompt form submit
  const handleCreateSubmit = async (data: Partial<AIPrompt>) => {
    try {
      const created = await aiConfigService.createPrompt(data);
      await loadData();
      setSelectedPrompt(created);
      toast({
        title: "Tạo prompt thành công",
        description: `Mẫu prompt "${created.name}" đã được thêm vào hệ thống.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi tạo prompt.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* 1. Page Header & Breadcrumbs */}
      <div className="space-y-3">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        >
          <Link href="/admin" className="hover:text-primary transition-colors font-medium">
            Tổng quan
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-600 dark:text-slate-400 font-medium">
            Cấu hình chatbot
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-800 dark:text-slate-200 font-semibold">
            Prompt & hướng dẫn
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white flex items-center gap-2.5">
              <span>Prompt & hướng dẫn</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-900/40 font-semibold">
                Prompt Engineering
              </span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Quản lý prompt hệ thống, hướng dẫn hành vi và các mẫu prompt được sử dụng bởi chatbot.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {selectedPrompt && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsVersionDrawerOpen(true)}
                className="h-9 px-3.5 text-xs border-slate-200 dark:border-slate-700 gap-1.5 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40"
              >
                <History className="w-4 h-4" />
                <span>Lịch sử phiên bản</span>
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              className="h-9 px-4 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-xl shadow-xs flex items-center gap-1.5 font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo prompt</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 2. Sub-Tabs Navigation */}
      <AiConfigTabsNav />

      {/* 3. Main Workspace */}
      {isLoading ? (
        <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl p-16 flex flex-col items-center justify-center min-h-[480px]">
          <Loader2 className="w-8 h-8 text-[#0866F5] animate-spin mb-3" />
          <span className="text-xs text-slate-500">Đang tải danh sách prompt...</span>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Cột trái: 35% -> lg:col-span-4 */}
            <div className="lg:col-span-4 w-full">
              <PromptList
                prompts={prompts}
                selectedPromptId={selectedPrompt?.id || ""}
                onSelectPrompt={(p) => setSelectedPrompt(p)}
                onOpenCreate={() => setIsCreateOpen(true)}
                onClonePrompt={handleClonePrompt}
                onSetDefault={handleSetDefault}
                onDeletePrompt={(p) => {
                  setPromptToDelete(p);
                  setIsDeleteOpen(true);
                }}
              />
            </div>

            {/* Cột phải: 65% -> lg:col-span-8 */}
            <div className="lg:col-span-8 w-full">
              <PromptEditor
                prompt={selectedPrompt}
                onSavePrompt={handleSavePrompt}
                onResetPrompt={handleResetPrompt}
                onClonePrompt={handleClonePrompt}
                onOpenVersionHistory={() => setIsVersionDrawerOpen(true)}
                isSaving={isSaving}
              />
            </div>
          </div>

          {/* Interactive Mock Prompt Runner Section */}
          {selectedPrompt && (
            <div className="w-full">
              <PromptTestPanel
                currentPrompt={selectedPrompt}
                allPrompts={prompts}
              />
            </div>
          )}
        </div>
      )}

      {/* Drawer Lịch sử phiên bản */}
      <PromptVersionDrawer
        open={isVersionDrawerOpen}
        onClose={() => setIsVersionDrawerOpen(false)}
        prompt={selectedPrompt}
        onRestoreVersion={handleRestoreVersion}
      />

      {/* Modal Tạo Prompt */}
      <PromptFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={handleCreateSubmit}
      />

      {/* Modal Xác nhận xóa */}
      <DeleteConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Xác nhận xóa mẫu Prompt"
        description="Bạn có chắc chắn muốn xóa mẫu prompt này? Thao tác này sẽ gỡ bỏ prompt khỏi hệ thống."
        itemTitle={promptToDelete?.name}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export function PromptConfigClient() {
  return (
    <ToastProvider>
      <PromptConfigContent />
    </ToastProvider>
  );
}

