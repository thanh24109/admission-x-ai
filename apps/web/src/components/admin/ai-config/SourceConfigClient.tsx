"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ChevronRight, Layers, Plus, Loader2, CheckCircle2 } from "lucide-react";
import { KnowledgeSource, RetrievalConfig } from "@/types/aiConfig";
import { aiConfigService } from "@/services/aiConfigService";
import { ToastProvider, useToast } from "./Toast";
import { AiConfigTabsNav } from "./AiConfigTabsNav";
import { SourceList } from "./SourceList";
import { SourcePriorityPanel } from "./SourcePriorityPanel";
import { SourceFormDialog } from "./SourceFormDialog";
import { Button } from "@/components/ui/button";

function SourceConfigContent() {
  const { toast } = useToast();
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [retrievalConfig, setRetrievalConfig] = useState<RetrievalConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Dialog
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [srcList, retConfig] = await Promise.all([
        aiConfigService.getSources(),
        aiConfigService.getRetrievalConfig(),
      ]);
      setSources(srcList);
      setRetrievalConfig(retConfig);
    } catch {
      toast({
        title: "Lỗi tải dữ liệu",
        description: "Không thể nạp danh sách nguồn tri thức.",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Toggle source on/off
  const handleToggleSource = async (id: string, isEnabled: boolean) => {
    try {
      await aiConfigService.toggleSource(id, isEnabled);
      await loadData();
      toast({
        title: isEnabled ? "Đã kích hoạt nguồn" : "Đã tạm dừng nguồn",
        description: `Trạng thái nguồn tri thức đã được cập nhật.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi cập nhật trạng thái.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  // Save reordered sources
  const handleSaveSources = async (orderedSources: KnowledgeSource[]) => {
    try {
      setIsSaving(true);
      await aiConfigService.updateSources(orderedSources);
      await loadData();
      toast({
        title: "Lưu thứ tự ưu tiên thành công",
        description: "Thứ tự ưu tiên các nguồn tri thức đã được áp dụng cho chatbot.",
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lưu thứ tự nguồn.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Save retrieval parameters
  const handleSaveRetrievalConfig = async (config: RetrievalConfig) => {
    try {
      setIsSaving(true);
      await aiConfigService.updateRetrievalConfig(config);
      await loadData();
      toast({
        title: "Lưu tham số truy xuất thành công",
        description: "Các quy tắc tìm kiếm RAG và ngưỡng tương đồng đã được cập nhật.",
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi lưu tham số truy xuất.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Reset defaults
  const handleResetDefaults = async () => {
    try {
      setIsSaving(true);
      await aiConfigService.resetSources();
      await loadData();
      toast({
        title: "Đã khôi phục mặc định",
        description: "Thứ tự nguồn và tham số truy xuất đã được đưa về cấu hình gốc EPU.",
        type: "info",
      });
    } catch {
      toast({
        title: "Lỗi",
        description: "Không thể khôi phục mặc định.",
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Create custom source
  const handleCreateSource = async (data: Partial<KnowledgeSource>) => {
    try {
      const created = await aiConfigService.createSource(data);
      await loadData();
      toast({
        title: "Thêm nguồn tri thức thành công",
        description: `Nguồn "${created.name}" đã được đưa vào danh sách.`,
        type: "success",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Lỗi khi thêm nguồn mới.";
      toast({
        title: "Lỗi",
        description: msg,
        type: "error",
      });
    }
  };

  const activeSourcesCount = sources.filter((s) => s.isEnabled).length;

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
            Nguồn chuyên tư vấn
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight text-[#07164F] dark:text-white">
                Nguồn chuyên tư vấn
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                <span>Đang áp dụng</span>
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-medium">
                {activeSourcesCount} / {sources.length} nguồn hoạt động
              </span>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Thiết lập độ ưu tiên và phạm vi sử dụng các nguồn tri thức cho chatbot khi trả lời câu hỏi.
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
            className="h-9 px-4 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-xl shadow-xs self-start sm:self-auto flex items-center gap-1.5 font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm nguồn</span>
          </Button>
        </div>
      </div>

      {/* 2. Sub-Tabs Navigation */}
      <AiConfigTabsNav />

      {/* 3. Main Workspace */}
      {isLoading || !retrievalConfig ? (
        <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl p-16 flex flex-col items-center justify-center min-h-[480px]">
          <Loader2 className="w-8 h-8 text-[#0866F5] animate-spin mb-3" />
          <span className="text-xs text-slate-500">Đang tải cấu hình nguồn tri thức...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Cột trái (38% -> lg:col-span-5) */}
          <div className="lg:col-span-5 w-full">
            <SourceList
              sources={sources}
              onToggleSource={handleToggleSource}
              onOpenCreate={() => setIsCreateOpen(true)}
            />
          </div>

          {/* Cột phải (62% -> lg:col-span-7) */}
          <div className="lg:col-span-7 w-full">
            <SourcePriorityPanel
              sources={sources}
              retrievalConfig={retrievalConfig}
              onSaveSources={handleSaveSources}
              onSaveRetrievalConfig={handleSaveRetrievalConfig}
              onResetDefaults={handleResetDefaults}
              isSaving={isSaving}
            />
          </div>
        </div>
      )}

      {/* Create Source Dialog */}
      <SourceFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={handleCreateSource}
        existingCount={sources.length}
      />
    </div>
  );
}

export function SourceConfigClient() {
  return (
    <ToastProvider>
      <SourceConfigContent />
    </ToastProvider>
  );
}

