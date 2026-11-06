"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Save,
  RotateCcw,
  Copy,
  CopyCheck,
  History,
  Sparkles,
  Info,
  Sliders,
  CheckCircle2,
  Loader2,
  FileCode2,
} from "lucide-react";
import { AIPrompt } from "@/types/aiConfig";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PromptEditorProps {
  prompt: AIPrompt | null;
  onSavePrompt: (promptId: string, content: string, isApplied: boolean) => Promise<void>;
  onResetPrompt: (prompt: AIPrompt) => void;
  onClonePrompt: (prompt: AIPrompt) => void;
  onOpenVersionHistory: () => void;
  isSaving?: boolean;
}

export function PromptEditor({
  prompt,
  onSavePrompt,
  onResetPrompt,
  onClonePrompt,
  onOpenVersionHistory,
  isSaving = false,
}: PromptEditorProps) {
  const [content, setContent] = useState("");
  const [isApplied, setIsApplied] = useState(true);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (prompt) {
      setContent(prompt.content);
      setIsApplied(prompt.isApplied);
      setHasUnsavedChanges(false);
    }
  }, [prompt]);

  if (!prompt) {
    return (
      <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl p-12 text-center flex flex-col items-center justify-center min-h-[500px]">
        <FileCode2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
          Chưa chọn prompt nào
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm">
          Vui lòng chọn một prompt từ danh sách bên trái để mở giao diện chỉnh sửa và kiểm thử.
        </p>
      </div>
    );
  }

  // Handle inserting placeholder variable at cursor position
  const handleInsertVariable = (variable: string) => {
    if (!textareaRef.current) return;
    const textarea = textareaRef.current;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentVal = textarea.value;

    const newVal = currentVal.substring(0, start) + variable + currentVal.substring(end);
    setContent(newVal);
    setHasUnsavedChanges(true);

    // Reposition cursor after inserted tag
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + variable.length, start + variable.length);
    }, 10);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleReset = () => {
    setContent(prompt.defaultContent);
    setHasUnsavedChanges(true);
  };

  const handleSave = async () => {
    await onSavePrompt(prompt.id, content, isApplied);
    setHasUnsavedChanges(false);
  };

  // Stats calculation
  const charCount = content.length;
  const lineCount = content.split("\n").length;
  const approxTokens = Math.ceil(charCount / 4);

  const variables = [
    { key: "{context}", label: "{context}", desc: "Ngữ cảnh tài liệu RAG truy xuất" },
    { key: "{question}", label: "{question}", desc: "Câu hỏi hiện tại của sinh viên" },
    { key: "{chat_history}", label: "{chat_history}", desc: "Lịch sử các lượt đối thoại" },
    { key: "{university_name}", label: "{university_name}", desc: "Trường Đại học Điện lực (EPU)" },
  ];

  return (
    <div className="bg-white dark:bg-[#0B1930] border border-[#E3ECF8] dark:border-[#253B5B] rounded-2xl shadow-xs overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-[#E3ECF8] dark:border-[#1E3048] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-900/40 flex items-center justify-center text-purple-600 dark:text-purple-400 font-bold shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-[#07164F] dark:text-white truncate">
                {prompt.name}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/40">
                {prompt.typeLabel}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {prompt.versions[0]?.version || "v1.0"}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {prompt.description}
            </p>
          </div>
        </div>

        {/* Toolbar Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          {/* Apply toggle */}
          <div className="flex items-center gap-2 mr-2 px-2.5 py-1 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Áp dụng:
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isApplied}
              onClick={() => {
                setIsApplied(!isApplied);
                setHasUnsavedChanges(true);
              }}
              className={cn(
                "relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none",
                isApplied ? "bg-[#0866F5]" : "bg-slate-300 dark:bg-slate-700"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                  isApplied ? "translate-x-4" : "translate-x-0"
                )}
              />
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="h-8 text-xs border-slate-200 dark:border-slate-700 gap-1.5"
            title="Sao chép nội dung prompt"
          >
            {copied ? (
              <>
                <CopyCheck className="w-3.5 h-3.5 text-emerald-500" />
                <span className="text-emerald-600">Đã chép</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Sao chép</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onClonePrompt(prompt)}
            className="h-8 text-xs border-slate-200 dark:border-slate-700"
            title="Nhân bản thành prompt mới"
          >
            Nhân bản
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenVersionHistory}
            className="h-8 text-xs border-slate-200 dark:border-slate-700 gap-1.5 text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40"
            title="Xem lịch sử các phiên bản"
          >
            <History className="w-3.5 h-3.5" />
            <span>Lịch sử ({prompt.versions.length})</span>
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isSaving}
            className="h-8 px-3.5 text-xs bg-[#0866F5] hover:bg-[#0756B5] text-white rounded-lg shadow-xs flex items-center gap-1.5"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Lưu thay đổi</span>
          </Button>
        </div>
      </div>

      {/* Unsaved changes notice */}
      {hasUnsavedChanges && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/40 px-4 py-1.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Có chỉnh sửa chưa được lưu vào phiên bản mới.</span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="text-[11px] underline font-medium hover:text-amber-900"
          >
            Khôi phục bản gốc
          </button>
        </div>
      )}

      {/* Main Textarea Workspace */}
      <div className="flex-1 p-4 flex flex-col min-h-0">
        <div className="relative flex-1 flex flex-col">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              setHasUnsavedChanges(true);
            }}
            placeholder="Nhập nội dung chỉ thị prompt tại đây..."
            spellCheck={false}
            className="w-full flex-1 min-h-[300px] p-4 text-xs font-mono leading-relaxed bg-[#F8FAFC] dark:bg-[#071326] border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0866F5] focus:bg-white dark:focus:bg-[#071326] transition-all resize-y"
          />
        </div>

        {/* Dynamic Placeholders Toolbar */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-semibold text-[#07164F] dark:text-slate-300">
              Chèn biến động:
            </span>
            {variables.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => handleInsertVariable(v.key)}
                title={v.desc}
                className="px-2.5 py-1 text-[11px] font-mono font-semibold rounded-md bg-blue-50 dark:bg-blue-950/60 text-[#0866F5] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-900/40 transition-colors shadow-2xs"
              >
                + {v.label}
              </button>
            ))}
          </div>

          {/* Counts */}
          <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
            <span>{lineCount} dòng</span>
            <span>{charCount.toLocaleString("vi-VN")} ký tự</span>
            <span className="text-purple-600 dark:text-purple-400 font-medium">
              ~{approxTokens.toLocaleString("vi-VN")} tokens
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

