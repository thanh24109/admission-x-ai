"use client";

import React, { useState } from "react";
import {
  Plus,
  Search,
  MoreVertical,
  Check,
  Edit2,
  Trash2,
  Star,
  Cpu,
  Sparkles,
  Zap,
} from "lucide-react";
import { AIModel } from "@/types/aiConfig";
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

interface ModelListProps {
  models: AIModel[];
  selectedModelId: string;
  onSelectModel: (model: AIModel) => void;
  onOpenCreate: () => void;
  onOpenEdit: (model: AIModel) => void;
  onSetDefault: (model: AIModel) => void;
  onDelete: (model: AIModel) => void;
}

export function ModelList({
  models,
  selectedModelId,
  onSelectModel,
  onOpenCreate,
  onOpenEdit,
  onSetDefault,
  onDelete,
}: ModelListProps) {
  const [search, setSearch] = useState("");

  const filtered = models.filter((m) => {
    const q = search.toLowerCase().trim();
    return (
      m.name.toLowerCase().includes(q) ||
      m.modelId.toLowerCase().includes(q) ||
      m.providerLabel.toLowerCase().includes(q) ||
      m.description.toLowerCase().includes(q)
    );
  });

  const getProviderIcon = (provider: string) => {
    switch (provider) {
      case "openai":
        return <Zap className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case "google":
        return <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      case "meta":
        return <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
      default:
        return <Cpu className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
    }
  };

  const getProviderBg = (provider: string) => {
    switch (provider) {
      case "openai":
        return "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/40";
      case "google":
        return "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-900/40";
      case "meta":
        return "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-900/40";
      default:
        return "bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-900/40";
    }
  };

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Header & Search */}
      <div className="p-4 border-b border-[#E3ECF8] dark:border-[#1E3048] space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#07164F] dark:text-white">
              Danh sách mô hình ({models.length})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Chọn mô hình để cấu hình tham số suy luận
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={onOpenCreate}
            className="h-8 px-3 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm mô hình</span>
          </Button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, ID, nhà cung cấp..."
            className="h-8 pl-8 text-xs bg-slate-50 dark:bg-[#071326] border-slate-200 dark:border-slate-800 rounded-lg placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Model Cards List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[640px] no-scrollbar">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500">
            Không tìm thấy mô hình phù hợp với từ khóa
          </div>
        ) : (
          filtered.map((model) => {
            const isSelected = model.id === selectedModelId;
            return (
              <div
                key={model.id}
                onClick={() => onSelectModel(model)}
                className={cn(
                  "group relative p-3.5 rounded-xl border transition-all cursor-pointer text-left",
                  isSelected
                    ? "bg-[#F0F5FD] dark:bg-[#142640] border-[#0866F5] shadow-xs"
                    : "bg-white dark:bg-[#0E1F38]/40 border-slate-200 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-900/60 hover:bg-slate-50/70 dark:hover:bg-[#142640]/50"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {/* Provider Icon */}
                    <div
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border",
                        getProviderBg(model.provider)
                      )}
                    >
                      {getProviderIcon(model.provider)}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#07164F] dark:text-white leading-tight">
                          {model.name}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                          ({model.modelId})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
                        {model.providerLabel}
                      </div>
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
                          onClick={() => onOpenEdit(model)}
                          className="cursor-pointer gap-2"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-blue-500" />
                          <span>Chỉnh sửa thông tin</span>
                        </DropdownMenuItem>
                        {!model.isDefault && (
                          <DropdownMenuItem
                            onClick={() => onSetDefault(model)}
                            className="cursor-pointer gap-2"
                          >
                            <Star className="w-3.5 h-3.5 text-amber-500" />
                            <span>Đặt làm mặc định</span>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          disabled={model.isDefault}
                          onClick={() => onDelete(model)}
                          className={cn(
                            "cursor-pointer gap-2",
                            model.isDefault
                              ? "text-slate-400 cursor-not-allowed"
                              : "text-rose-600 focus:text-rose-600"
                          )}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa mô hình</span>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Description */}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                  {model.description}
                </p>

                {/* Badges footer */}
                <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80">
                  {model.isDefault && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      <span>Mặc định</span>
                    </span>
                  )}
                  {isSelected && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-[#0866F5] dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                      <Check className="w-2.5 h-2.5 stroke-[2.5]" />
                      <span>Đang chọn</span>
                    </span>
                  )}
                  <span className="ml-auto text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                    Context: {(model.contextWindow / 1000).toLocaleString("vi-VN")}k
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

