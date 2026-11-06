"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ChevronRight, Cpu, Plus, Sparkles, Loader2 } from "lucide-react";
import { AIModel } from "@/types/aiConfig";
import { aiConfigService } from "@/services/aiConfigService";
import { ToastProvider, useToast } from "./Toast";
import { AiConfigTabsNav } from "./AiConfigTabsNav";
import { ModelList } from "./ModelList";
import { ModelConfigPanel } from "./ModelConfigPanel";
import { ModelFormDialog } from "./ModelFormDialog";
import { DeleteConfirmDialog } from "./DeleteConfirmDialog";
import { Button } from "@/components/ui/button";

function ModelConfigContent() {
  const { toast } = useToast();
  const [models, setModels] = useState<AIModel[]>([]);
  const [selectedModel, setSelectedModel] = useState<AIModel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Dialogs
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [modelToEdit, setModelToEdit] = useState<AIModel | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [modelToDelete, setModelToDelete] = useState<AIModel | null>(null);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const list = await aiConfigService.getModels();
      setModels(list);
      if (list.length > 0) {
        // preserve currently selected if exists, otherwise default
        setSelectedModel((prev) => {
          if (prev) {
            const found = list.find((m) => m.id === prev.id);
            return found || list[0];
          }
          const defaultModel = list.find((m) => m.isDefault) || list[0];
          return defaultModel;
        });
      }
    } catch {
      toast({
        title: "Lỗi tải dữ liệu",
        description: "Không thể nạp danh sách mô hình AI.",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Save changes to model configuration
  const handleSaveModel = async (updatedModel: AIModel) => {
    try {
      setIsSaving(true);
      const saved = await aiConfigService.updateModel(updatedModel.id, updatedModel);
      await loadData();
      setSelectedModel(saved);
      toast({
        title: "Lưu cấu hình thành công",
        description: `Đã cập nhật các tham số suy luận cho mô hình ${saved.name}.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Không thể lưu cấu hình mô hình.";
      toast({
        title: "Lỗi lưu cấu hình",
        description: msg,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Set default model
  const handleSetDefault = async (model: AIModel) => {
    try {
      const updated = await aiConfigService.setDefaultModel(model.id);
      await loadData();
      setSelectedModel(updated);
      toast({
        title: "Đã đổi mô hình mặc định",
        description: `${updated.name} hiện là mô hình mặc định chính thức phục vụ chatbot EPU.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi đặt mô hình mặc định.";
      toast({
        title: "Thao tác thất bại",
        description: msg,
        type: "error",
      });
    }
  };

  // Create or edit model modal submit
  const handleFormSubmit = async (data: Partial<AIModel>) => {
    if (modelToEdit) {
      await aiConfigService.updateModel(modelToEdit.id, data);
      toast({
        title: "Cập nhật mô hình thành công",
        description: `Thông tin mô hình ${data.name || modelToEdit.name} đã được cập nhật.`,
        type: "success",
      });
    } else {
      const created = await aiConfigService.createModel(data);
      setSelectedModel(created);
      toast({
        title: "Thêm mô hình mới thành công",
        description: `Mô hình ${created.name} đã được thêm vào hệ thống.`,
        type: "success",
      });
    }
    await loadData();
  };

  // Delete model
  const handleConfirmDelete = async () => {
    if (!modelToDelete) return;
    try {
      const res = await aiConfigService.deleteModel(modelToDelete.id);
      if (!res.success) {
        toast({
          title: "Không thể xóa",
          description: res.message || "Không thể xóa mô hình này.",
          type: "error",
        });
        setIsDeleteOpen(false);
        return;
      }

      toast({
        title: "Đã xóa mô hình",
        description: `Đã gỡ bỏ mô hình ${modelToDelete.name} khỏi danh sách.`,
        type: "success",
      });
      setIsDeleteOpen(false);
      await loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Đã xảy ra lỗi khi xóa.";
      toast({
        title: "Lỗi xóa mô hình",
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
            Mô hình & tham số
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white flex items-center gap-2.5">
              <span>Mô hình & tham số</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40 font-semibold">
                LLM Engine
              </span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Quản lý mô hình ngôn ngữ, tham số sinh câu trả lời và các thiết lập suy luận cho chatbot.
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => {
              setModelToEdit(null);
              setIsFormOpen(true);
            }}
            className="h-9 px-4 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-xl shadow-xs self-start sm:self-auto flex items-center gap-1.5 font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm mô hình</span>
          </Button>
        </div>
      </div>

      {/* 2. Sub-Tabs Navigation */}
      <AiConfigTabsNav />

      {/* 3. Main Workspace */}
      {isLoading ? (
        <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl p-16 flex flex-col items-center justify-center min-h-[480px]">
          <Loader2 className="w-8 h-8 text-[#0866F5] animate-spin mb-3" />
          <span className="text-xs text-slate-500">Đang tải cấu hình mô hình...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Cột trái (35% -> lg:col-span-4 hoặc 5) */}
          <div className="lg:col-span-4 xl:col-span-4 w-full">
            <ModelList
              models={models}
              selectedModelId={selectedModel?.id || ""}
              onSelectModel={(m) => setSelectedModel(m)}
              onOpenCreate={() => {
                setModelToEdit(null);
                setIsFormOpen(true);
              }}
              onOpenEdit={(m) => {
                setModelToEdit(m);
                setIsFormOpen(true);
              }}
              onSetDefault={handleSetDefault}
              onDelete={(m) => {
                setModelToDelete(m);
                setIsDeleteOpen(true);
              }}
            />
          </div>

          {/* Cột phải (65% -> lg:col-span-8) */}
          <div className="lg:col-span-8 xl:col-span-8 w-full">
            <ModelConfigPanel
              model={selectedModel}
              allModels={models}
              onSaveModel={handleSaveModel}
              onSetDefault={handleSetDefault}
              isSaving={isSaving}
            />
          </div>
        </div>
      )}

      {/* Form Dialog */}
      <ModelFormDialog
        open={isFormOpen}
        onOpenChange={setIsFormOpen}
        modelToEdit={modelToEdit}
        onSubmit={handleFormSubmit}
      />

      {/* Delete Dialog */}
      <DeleteConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Xác nhận xóa mô hình AI"
        description="Bạn có chắc chắn muốn xóa mô hình này? Thao tác này sẽ gỡ bỏ mô hình khỏi danh sách lựa chọn của hệ thống."
        itemTitle={modelToDelete ? `${modelToDelete.name} (${modelToDelete.modelId})` : undefined}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export function ModelConfigClient() {
  return (
    <ToastProvider>
      <ModelConfigContent />
    </ToastProvider>
  );
}

