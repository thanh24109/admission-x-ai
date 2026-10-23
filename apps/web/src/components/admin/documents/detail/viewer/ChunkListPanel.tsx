"use client";

import React, { useState, useMemo } from "react";
import { Search, Filter, Layers, CheckCircle2, ChevronRight, X } from "lucide-react";
import { DocumentChunk } from "@/types/documentChunk";
import { searchChunks } from "@/data/documentChunksMock";

interface ChunkListPanelProps {
  chunks: DocumentChunk[];
  selectedChunkId: string | null;
  onSelectChunk: (chunk: DocumentChunk) => void;
}

export function ChunkListPanel({
  chunks,
  selectedChunkId,
  onSelectChunk,
}: ChunkListPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [pageFilter, setPageFilter] = useState<number | "all">("all");

  // Get unique page numbers for filtering
  const availablePages = useMemo(() => {
    const pages = Array.from(new Set(chunks.map((c) => c.pageNumber))).sort(
      (a, b) => a - b
    );
    return pages;
  }, [chunks]);

  // Filter chunks based on search query and page filter
  const filteredChunks = useMemo(() => {
    return searchChunks(chunks, searchQuery, pageFilter);
  }, [chunks, searchQuery, pageFilter]);

  return (
    <div className="bg-white dark:bg-[#0A1730] border border-[#E3ECF8] dark:border-[#1E3250] rounded-2xl shadow-xs flex flex-col h-[680px] sm:h-[740px] xl:h-[780px] overflow-hidden transition-colors">
      {/* 1. Header with title & count */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0866F5] dark:text-[#238BFF] flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <h3 className="font-extrabold text-sm text-[#07164F] dark:text-white">
              Các chunk đã trích xuất
            </h3>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0866F5] dark:text-blue-300 text-xs font-bold font-mono">
            {filteredChunks.length} / {chunks.length}
          </span>
        </div>

        {/* 2. Search & Page Filter Controls */}
        <div className="mt-3 space-y-2">
          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo ID, từ khóa, số trang..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#071328] text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#0866F5] focus:border-[#0866F5] placeholder:text-slate-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="Xóa tìm kiếm"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Page Filter pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 text-[11px]">
            <span className="text-slate-400 shrink-0 text-[10px] font-medium flex items-center gap-1">
              <Filter className="w-3 h-3" /> Trang:
            </span>
            <button
              type="button"
              onClick={() => setPageFilter("all")}
              className={`px-2 py-0.5 rounded-md font-medium shrink-0 cursor-pointer transition-colors ${
                pageFilter === "all"
                  ? "bg-[#0866F5] text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200"
              }`}
            >
              Tất cả
            </button>
            {availablePages.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setPageFilter(page)}
                className={`px-2 py-0.5 rounded-md font-medium font-mono shrink-0 cursor-pointer transition-colors ${
                  pageFilter === page
                    ? "bg-[#0866F5] text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200"
                }`}
              >
                Trang {page}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Chunk List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-2 space-y-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700">
        {filteredChunks.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Không tìm thấy chunk nào phù hợp với bộ lọc.
          </div>
        ) : (
          filteredChunks.map((chunk) => {
            const isSelected = selectedChunkId === chunk.id;

            return (
              <div
                key={chunk.id}
                onClick={() => onSelectChunk(chunk)}
                className={`p-3 rounded-xl cursor-pointer transition-all ${
                  isSelected
                    ? "bg-blue-50/90 dark:bg-blue-950/60 border border-[#0866F5]/40 dark:border-blue-700/60 shadow-xs ring-1 ring-[#0866F5]/20"
                    : "hover:bg-slate-50 dark:hover:bg-[#0c1c38]/70 border border-transparent"
                }`}
              >
                {/* Header: Chunk ID + Page Badge */}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono text-xs font-extrabold ${
                        isSelected
                          ? "text-[#0866F5] dark:text-[#238BFF]"
                          : "text-[#07164F] dark:text-white"
                      }`}
                    >
                      Chunk #{chunk.chunkIndex}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      ({chunk.tokenCount} tokens)
                    </span>
                  </div>

                  <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    Trang {chunk.pageNumber}
                  </span>
                </div>

                {/* Section title (if present) */}
                {chunk.sectionTitle && (
                  <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 line-clamp-1 mb-1">
                    {chunk.sectionTitle}
                  </p>
                )}

                {/* Content snippet */}
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                  {chunk.content}
                </p>

                {/* Footer: status indicator */}
                <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/40 text-[10px] text-slate-400">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    Indexed
                  </span>
                  <span className="flex items-center gap-0.5 text-[#0866F5] dark:text-blue-400 font-medium">
                    Xem & Trích dẫn
                    <ChevronRight className="w-3 h-3" />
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
