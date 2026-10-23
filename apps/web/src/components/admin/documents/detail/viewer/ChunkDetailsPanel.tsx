"use client";

import React, { useState } from "react";
import {
  FileText,
  Copy,
  Check,
  Hash,
  BookOpen,
  Cpu,
  Database,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { DocumentChunk } from "@/types/documentChunk";

interface ChunkDetailsPanelProps {
  chunk: DocumentChunk | null;
  onNavigateToPage?: (page: number) => void;
}

export function ChunkDetailsPanel({
  chunk,
  onNavigateToPage,
}: ChunkDetailsPanelProps) {
  const [copiedText, setCopiedText] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  if (!chunk) {
    return (
      <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-6 text-center text-xs text-slate-500 shadow-xs">
        Chọn một chunk từ danh sách để xem chi tiết nội dung và siêu dữ liệu.
      </div>
    );
  }

  const handleCopyText = () => {
    navigator.clipboard.writeText(chunk.content);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(chunk.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 shadow-xs space-y-4 transition-colors">
      {/* 1. Header with title & copy actions */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-[#238BFF] flex items-center justify-center">
            <Hash className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-[#07164F] dark:text-white">
              Chi tiết chunk #{chunk.chunkIndex}
            </h3>
            <span className="text-[10px] text-slate-400 font-mono">
              {chunk.id}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyId}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs transition-colors cursor-pointer"
          title="Sao chép ID chunk"
        >
          {copiedId ? (
            <Check className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* 2. Full Chunk Content Box */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Nội dung đầy đủ
          </span>
          <button
            type="button"
            onClick={handleCopyText}
            className="text-[11px] font-semibold text-[#0866F5] dark:text-[#238BFF] hover:underline flex items-center gap-1 cursor-pointer"
          >
            {copiedText ? (
              <>
                <Check className="w-3 h-3 text-emerald-600" />
                <span className="text-emerald-600">Đã chép</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Sao chép</span>
              </>
            )}
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#071328] border border-slate-200/80 dark:border-slate-800 font-sans text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto scrollbar-thin select-text">
          {chunk.content}
        </div>
      </div>

      {/* 3. Metadata Key-Value List */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Vị trí trang</span>
          <button
            type="button"
            onClick={() => onNavigateToPage?.(chunk.pageNumber)}
            className="font-bold text-[#0866F5] dark:text-[#238BFF] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Trang {chunk.pageNumber}</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Số lượng tokens</span>
          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
            {chunk.tokenCount} tokens
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Độ dài ký tự</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {chunk.charCount} ký tự
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Model Embedding</span>
          <span className="font-mono text-[11px] text-purple-600 dark:text-purple-400 font-semibold">
            {chunk.embeddingModel}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#64748B] dark:text-[#94A3B8]">Vector Identifier</span>
          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate max-w-[140px]">
            {chunk.vectorId}
          </span>
        </div>
      </div>
    </div>
  );
}
