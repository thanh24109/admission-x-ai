"use client";

import React, { useState } from "react";
import {
  Quote,
  Copy,
  Check,
  ExternalLink,
  Bot,
  Sparkles,
  Info,
} from "lucide-react";
import { DocumentChunk } from "@/types/documentChunk";

interface CitationPreviewCardProps {
  chunk: DocumentChunk | null;
  onNavigateToPage?: (page: number) => void;
}

export function CitationPreviewCard({
  chunk,
  onNavigateToPage,
}: CitationPreviewCardProps) {
  const [copiedCitation, setCopiedCitation] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!chunk) return null;

  const citationLabel = `[Nguồn: ${chunk.documentTitle} - Trang ${chunk.pageNumber}]`;
  const citationExcerpt = chunk.highlightText || chunk.content.slice(0, 180) + "...";

  const handleCopyCitation = () => {
    const fullCitationText = `"${citationExcerpt}" — Trích dẫn từ ${chunk.documentTitle}, Trang ${chunk.pageNumber} (Chunk #${chunk.chunkIndex}, EPU RAG Knowledge Base)`;
    navigator.clipboard.writeText(fullCitationText);
    setCopiedCitation(true);
    setTimeout(() => setCopiedCitation(false), 2000);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/admin/documents/${chunk.documentId}?tab=chunks&chunk=${chunk.id}&page=${chunk.pageNumber}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl p-5 shadow-xs space-y-4 transition-colors">
      {/* 1. Header */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Quote className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-[#07164F] dark:text-white">
              Trích dẫn khi chatbot trả lời
            </h3>
            <span className="text-[10px] text-slate-400">
              RAG Source Citation Inspector
            </span>
          </div>
        </div>
      </div>

      {/* 2. Informative disclaimer */}
      <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-[11px] text-blue-800 dark:text-blue-300 flex items-start gap-2">
        <Info className="w-3.5 h-3.5 text-[#0866F5] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Mô phỏng cấu trúc trích dẫn nguồn văn bản khi AI trợ lý học vụ trả lời câu hỏi của sinh viên.
        </p>
      </div>

      {/* 3. The Citation Card as seen by User */}
      <div className="p-3.5 rounded-xl bg-[#F8FAFD] dark:bg-[#071328] border border-blue-200/70 dark:border-blue-900/50 space-y-2.5 relative">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#0866F5] dark:text-blue-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Nguồn tham khảo chính thức
          </span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-blue-100/70 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-bold">
            Trang {chunk.pageNumber} • Chunk #{chunk.chunkIndex}
          </span>
        </div>

        <h4 className="font-bold text-xs text-[#07164F] dark:text-white leading-snug">
          {chunk.documentTitle}
        </h4>

        {/* Excerpt quote */}
        <blockquote className="p-2.5 rounded-lg bg-white dark:bg-[#0c1c38] border-l-2 border-[#0866F5] text-xs text-slate-700 dark:text-slate-300 italic leading-relaxed">
          &ldquo;{citationExcerpt}&rdquo;
        </blockquote>

        <div className="pt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono">
          <span>{citationLabel}</span>
          {chunk.similarityScore && (
            <span>Độ tương đồng: {(chunk.similarityScore * 100).toFixed(1)}%</span>
          )}
        </div>
      </div>

      {/* 4. Citation Actions */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={handleCopyCitation}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shadow-xs"
        >
          {copiedCitation ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-600">Đã chép</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Chép trích dẫn</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0c1c38] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shadow-xs"
        >
          {copiedLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span className="text-emerald-600">Đã chép link</span>
            </>
          ) : (
            <>
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Chép liên kết</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
