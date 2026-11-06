"use client";

import React from "react";
import {
  Plus,
  Database,
  Globe,
  HelpCircle,
  FileCheck2,
  Layers,
  CheckCircle2,
  AlertCircle,
  MoreVertical,
  Trash2,
} from "lucide-react";
import { KnowledgeSource } from "@/types/aiConfig";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SourceListProps {
  sources: KnowledgeSource[];
  onToggleSource: (id: string, isEnabled: boolean) => Promise<void>;
  onOpenCreate: () => void;
  onDeleteSource?: (id: string) => void;
}

export function SourceList({
  sources,
  onToggleSource,
  onOpenCreate,
  onDeleteSource,
}: SourceListProps) {
  const getSourceIcon = (type: string) => {
    switch (type) {
      case "rag":
        return <Database className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      case "cms":
        return <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case "faq":
        return <HelpCircle className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case "policy":
        return <FileCheck2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      default:
        return <Layers className="w-4 h-4 text-slate-600 dark:text-slate-400" />;
    }
  };

  const getSourceBg = (type: string) => {
    switch (type) {
      case "rag":
        return "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900/40";
      case "cms":
        return "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/40";
      case "faq":
        return "bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-900/40";
      case "policy":
        return "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/40";
      default:
        return "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700";
    }
  };

  const activeCount = sources.filter((s) => s.isEnabled).length;

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-[#E3ECF8] dark:border-[#1E3048] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white">
              Nguồn tri thức ({sources.length})
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
              {activeCount} đang bật
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Quản lý kích hoạt các kênh tri thức RAG & CMS
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={onOpenCreate}
          className="h-8 px-3 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-xs flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Thêm nguồn</span>
        </Button>
      </div>

      {/* List */}
      <div className="p-3 space-y-2.5 overflow-y-auto max-h-[640px] no-scrollbar">
        {sources.map((source) => (
          <div
            key={source.id}
            className={cn(
              "p-3.5 rounded-xl border transition-all",
              source.isEnabled
                ? "bg-white dark:bg-[#0E1F38]/40 border-slate-200 dark:border-slate-800 shadow-xs"
                : "bg-slate-50/70 dark:bg-[#071326]/40 border-slate-200/60 dark:border-slate-800/40 opacity-70"
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border mt-0.5",
                    getSourceBg(source.type)
                  )}
                >
                  {getSourceIcon(source.type)}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-[#07164F] dark:text-white leading-tight">
                      {source.name}
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      #{source.priority}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 dark:text-slate-500 font-medium mt-0.5">
                    {source.typeLabel} {source.itemCount !== undefined && `• ${source.itemCount} mục`}
                  </div>
                </div>
              </div>

              {/* Toggle switch */}
              <div className="shrink-0 flex items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={source.isEnabled}
                  onClick={() => onToggleSource(source.id, !source.isEnabled)}
                  className={cn(
                    "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                    source.isEnabled ? "bg-[#0866F5]" : "bg-slate-300 dark:bg-slate-700"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                      source.isEnabled ? "translate-x-4" : "translate-x-0"
                    )}
                  />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2.5 leading-relaxed">
              {source.description}
            </p>

            <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                {source.isEnabled ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Đang kích hoạt</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3 text-slate-400" />
                    <span>Tạm dừng</span>
                  </>
                )}
              </span>

              {source.lastIndexedAt && (
                <span>Đồng bộ: {source.lastIndexedAt}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

