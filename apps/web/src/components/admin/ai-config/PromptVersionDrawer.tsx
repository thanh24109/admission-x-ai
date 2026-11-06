"use client";

import React, { useState } from "react";
import { X, History, RotateCcw, Eye, Clock, User, Check } from "lucide-react";
import { AIPrompt, PromptVersion } from "@/types/aiConfig";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface PromptVersionDrawerProps {
  open: boolean;
  onClose: () => void;
  prompt: AIPrompt | null;
  onRestoreVersion: (version: PromptVersion) => Promise<void>;
}

export function PromptVersionDrawer({
  open,
  onClose,
  prompt,
  onRestoreVersion,
}: PromptVersionDrawerProps) {
  const [previewVersion, setPreviewVersion] = useState<PromptVersion | null>(null);

  if (!open || !prompt) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-2xs z-40 transition-opacity animate-in fade-in"
      />

      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[480px] bg-white dark:bg-[#0B1930] border-l border-[#E3ECF8] dark:border-[#253B5B] shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-4 border-b border-[#E3ECF8] dark:border-[#1E3048] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#07164F] dark:text-white">
                Lịch sử phiên bản
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {prompt.name} ({prompt.versions.length} bản ghi)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Versions List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
          {prompt.versions.map((ver, idx) => {
            const isCurrent = idx === 0;
            return (
              <div
                key={ver.id}
                className={cn(
                  "p-3.5 rounded-xl border transition-all space-y-2",
                  isCurrent
                    ? "bg-blue-50/40 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900/50"
                    : "bg-slate-50/50 dark:bg-[#071326]/50 border-slate-200 dark:border-slate-800 hover:border-slate-300"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0866F5]">
                      {ver.version}
                    </span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200">
                        Hiện tại
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {ver.updatedAt}
                  </span>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <User className="w-3 h-3 text-slate-400" />
                  <span>Người sửa: <strong className="text-slate-700 dark:text-slate-200">{ver.author}</strong></span>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0B1930] p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800/80 leading-relaxed font-sans">
                  {ver.changeSummary}
                </p>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setPreviewVersion(ver)}
                    className="h-7 text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 gap-1"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Xem nội dung</span>
                  </Button>

                  {!isCurrent && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        onRestoreVersion(ver);
                        onClose();
                      }}
                      className="h-7 text-[11px] text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/50 gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Khôi phục bản này</span>
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preview Dialog */}
      {previewVersion && (
        <Dialog
          open={Boolean(previewVersion)}
          onOpenChange={(isOpen) => !isOpen && setPreviewVersion(null)}
        >
          <DialogContent className="max-w-2xl p-6 bg-white dark:bg-[#0B1930] border-[#E3ECF8] dark:border-[#253B5B]">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-[#07164F] dark:text-white flex items-center gap-2">
                <span>Nội dung phiên bản</span>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                  {previewVersion.version}
                </span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3 pt-2">
              <div className="text-xs text-slate-500">
                Ghi chú: {previewVersion.changeSummary} • Thời gian: {previewVersion.updatedAt}
              </div>
              <div className="max-h-[380px] overflow-y-auto p-4 rounded-xl bg-slate-50 dark:bg-[#071326] border border-slate-200 dark:border-slate-800 text-xs font-mono leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100">
                {previewVersion.content}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

