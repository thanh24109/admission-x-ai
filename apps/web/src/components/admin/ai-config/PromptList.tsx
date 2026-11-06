"use client";

import React, { useState } from "react";
import {
  Plus,
  Search,
  MoreVertical,
  Star,
  Copy,
  CopyCheck,
  FileCode,
  Sparkles,
  BookOpen,
  GraduationCap,
  Quote,
  Trash2,
  Check,
} from "lucide-react";
import { AIPrompt } from "@/types/aiConfig";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface PromptListProps {
  prompts: AIPrompt[];
  selectedPromptId: string;
  onSelectPrompt: (prompt: AIPrompt) => void;
  onOpenCreate: () => void;
  onClonePrompt: (prompt: AIPrompt) => void;
  onSetDefault: (prompt: AIPrompt) => void;
  onDeletePrompt: (prompt: AIPrompt) => void;
}

export function PromptList({
  prompts,
  selectedPromptId,
  onSelectPrompt,
  onOpenCreate,
  onClonePrompt,
  onSetDefault,
  onDeletePrompt,
}: PromptListProps) {
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = prompts.filter((p) => {
    const q = search.toLowerCase().trim();
    return (
      p.name.toLowerCase().includes(q) ||
      p.typeLabel.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q)
    );
  });

  const getPromptIcon = (type: string) => {
    switch (type) {
      case "system":
        return <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
      case "academic_qa":
        return <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      case "admissions":
        return <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case "citation_format":
        return <Quote className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      default:
        return <FileCode className="w-4 h-4 text-slate-600 dark:text-slate-400" />;
    }
  };

  const handleCopyContent = (e: React.MouseEvent, prompt: AIPrompt) => {
    e.stopPropagation();
    navigator.clipboard.writeText(prompt.content);
    setCopiedId(prompt.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-[#E3ECF8] dark:border-[#1E3048] space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white">
              Danh sách Prompt ({prompts.length})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Chọn mẫu prompt để xem nội dung và chỉnh sửa
            </p>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={onOpenCreate}
            className="h-8 px-3 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo prompt</span>
          </Button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên prompt, phân loại..."
            className="h-8 pl-8 text-xs bg-slate-50 dark:bg-[#071326] border-slate-200 dark:border-slate-800 rounded-lg placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* List */}
      <div className="p-3 space-y-2 overflow-y-auto max-h-[640px] no-scrollbar">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500">
            Không tìm thấy prompt phù hợp
          </div>
        ) : (
          filtered.map((prompt) => {
            const isSelected = prompt.id === selectedPromptId;
            return (
              <div
                key={prompt.id}
                onClick={() => onSelectPrompt(prompt)}
                className={cn(
                  "p-3 rounded-xl border transition-all cursor-pointer text-left",
                  isSelected
                    ? "bg-[#F0F5FD] dark:bg-[#142640] border-[#0866F5] shadow-xs"
                    : "bg-white dark:bg-[#0E1F38]/40 border-slate-200 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-900/60 hover:bg-slate-50/70"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      {getPromptIcon(prompt.type)}
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#07164F] dark:text-white leading-tight truncate">
                        {prompt.name}
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium mt-0.5 inline-block">
                        {prompt.typeLabel} • {prompt.versions.length} phiên bản
                      </span>
                    </div>
                  </div>

                  {/* Actions Dropdown */}
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="shrink-0 -mr-1 -mt-1"
                  >
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44 text-xs">
                        <DropdownMenuItem
                          onClick={(e) => handleCopyContent(e, prompt)}
                          className="cursor-pointer gap-2"
                        >
                          {copiedId === prompt.id ? (
                            <>
                              <CopyCheck className="w-3.5 h-3.5 text-emerald-500" />
                              <span className="text-emerald-600">Đã sao chép!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              <span>Sao chép nội dung</span>
                            </>
                          )}
                        </DropdownMenuItem>

                        <DropdownMenuItem
                          onClick={() => onClonePrompt(prompt)}
                          className="cursor-pointer gap-2"
                        >
                          <Copy className="w-3.5 h-3.5 text-blue-500" />
                          <span>Nhân bản prompt</span>
                        </DropdownMenuItem>

                        {!prompt.isDefault && (
                          <DropdownMenuItem
                            onClick={() => onSetDefault(prompt)}
                            className="cursor-pointer gap-2"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-500" />
                            <span>Đặt làm mặc định</span>
                          </DropdownMenuItem>
                        )}

                        <DropdownMenuSeparator />

                        <DropdownMenuItem
                          disabled={prompt.isDefault}
                          onClick={() => onDeletePrompt(prompt)}
                          className={cn(
                            "cursor-pointer gap-2",
                            prompt.isDefault
                              ? "text-slate-400 cursor-not-allowed"
                              : "text-rose-600 focus:text-rose-600"
                          )}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa prompt</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                  {prompt.description}
                </p>

                {/* Footer Badges */}
                <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px]">
                  {prompt.isDefault && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      <span>Mặc định</span>
                    </span>
                  )}
                  {prompt.isApplied && (
                    <span className="px-2 py-0.5 rounded-full font-semibold bg-blue-50 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                      Đang áp dụng
                    </span>
                  )}
                  {isSelected && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[#0866F5] font-semibold">
                      <Check className="w-3 h-3 stroke-[2.5]" />
                      <span>Đang mở</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

