"use client";

import React, { FormEvent, useCallback, useEffect, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { ApiError } from "@/lib/apiClient";
import { formatSimilarity } from "@/lib/review";
import type { ChunkSearchResult, DocumentChunkView } from "@/lib/review";
import type { ReviewService } from "@/services/reviewService";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "../detailStyles";
import { PipelineUnavailable } from "../PipelineUnavailable";
import { BADGE, TONE } from "./liveMeta";

interface LiveChunksTabProps {
  documentId: string;
  service: ReviewService;
  /** Changes when the pipeline moved (a new index job): the chunks are loaded again. */
  refreshKey: string;
  onOpenReview: () => void;
}

function ChunkCard({ chunk, minSimilarity }: { chunk: DocumentChunkView; minSimilarity?: number }) {
  const below = chunk.similarity !== null && minSimilarity !== undefined && chunk.similarity < minSimilarity;
  return (
    <li className={cn("rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] p-3", below && "opacity-60")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#07164F] dark:text-white">
            #{chunk.no} · {chunk.headingPath || "(Phần mở đầu)"}
          </p>
          <p className={DETAIL_MUTED}>
            {chunk.pages.length > 0 ? `Trang ${chunk.pages.join(", ")} · ` : ""}
            {chunk.charCount.toLocaleString("vi-VN")} ký tự
          </p>
        </div>
        {chunk.similarity !== null && (
          <span className={cn(BADGE, below ? TONE.neutral : TONE.success)} title="Độ tương đồng cosine với câu hỏi">
            {formatSimilarity(chunk.similarity)}
            {below ? " · dưới ngưỡng" : ""}
          </span>
        )}
      </div>
      <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
        {chunk.content}
      </pre>
    </li>
  );
}

/** Indexed chunks of the document, and a search box to see which chunks a question finds. */
export function LiveChunksTab({ documentId, service, refreshKey, onOpenReview }: LiveChunksTabProps) {
  const [chunks, setChunks] = useState<DocumentChunkView[] | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<ChunkSearchResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setChunks(await service.chunks(documentId));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không tải được danh sách chunk.");
    }
  }, [service, documentId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const search = async (event: FormEvent) => {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true);
    setSearchError(null);
    try {
      setResult(await service.searchChunks(documentId, query.trim()));
    } catch (err) {
      setSearchError(err instanceof ApiError ? err.message : "Không tìm được.");
    } finally {
      setSearching(false);
    }
  };

  if (error && chunks === undefined) return <PipelineUnavailable title="Không tải được chunk" description={error} />;
  if (chunks === undefined) return <p className={`${DETAIL_MUTED} py-10 text-center`}>Đang tải chunk...</p>;
  if (chunks.length === 0) {
    return (
      <div className="space-y-3">
        <PipelineUnavailable
          title="Chưa có chunk"
          description="Chunk được tạo sau khi ADMIN duyệt trích xuất và duyệt sàng lọc ở tab Duyệt & sàng lọc."
        />
        <div className="flex justify-center">
          <button type="button" onClick={onOpenReview} className={DETAIL_SECONDARY_BUTTON}>
            Đi tới Duyệt &amp; sàng lọc
          </button>
        </div>
      </div>
    );
  }

  const totalChars = chunks.reduce((sum, chunk) => sum + chunk.charCount, 0);

  return (
    <div className="space-y-4">
      <div className={`${DETAIL_CARD} p-4 flex flex-wrap items-center gap-2`}>
        <span className={cn(BADGE, TONE.success)}>{chunks.length} chunk</span>
        <span className={DETAIL_MUTED}>
          {totalChars.toLocaleString("vi-VN")} ký tự · {chunks[0].model}
        </span>
      </div>

      <section className={`${DETAIL_CARD} p-4 space-y-3`} aria-label="Kiểm thử tìm kiếm">
        <h2 className={DETAIL_CARD_TITLE}>Kiểm thử tìm kiếm</h2>
        <p className={DETAIL_MUTED}>
          Nhập một câu hỏi để xem chunk nào của tài liệu này được tìm thấy và độ tương đồng bao nhiêu. Chat chỉ dùng
          các chunk đạt ngưỡng.
        </p>
        <form onSubmit={search} className="flex flex-wrap gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ví dụ: Điều kiện xét học bổng khuyến khích học tập là gì?"
            aria-label="Câu hỏi thử"
            className="flex-1 min-w-[240px] h-9 px-3 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#071328] text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <button
            type="submit"
            disabled={searching || query.trim().length < 2}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-xs font-semibold bg-[#0866F5] text-white hover:bg-[#0757D1] disabled:opacity-60 cursor-pointer"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            Tìm
          </button>
          {result && (
            <button type="button" onClick={() => setResult(null)} className={DETAIL_SECONDARY_BUTTON}>
              <X className="w-3.5 h-3.5" />
              Xóa kết quả
            </button>
          )}
        </form>
        {searchError && <p className="text-xs text-rose-600 dark:text-rose-400">{searchError}</p>}
        {result && (
          <div className="space-y-2">
            <p className={DETAIL_MUTED}>
              {result.results.filter((c) => (c.similarity ?? 0) >= result.minSimilarity).length}/{result.results.length} chunk
              đạt ngưỡng {formatSimilarity(result.minSimilarity)}
            </p>
            <ul className="space-y-2">
              {result.results.map((chunk) => (
                <ChunkCard key={chunk.id} chunk={chunk} minSimilarity={result.minSimilarity} />
              ))}
            </ul>
          </div>
        )}
      </section>

      {!result && (
        <section className={`${DETAIL_CARD} p-4 space-y-2`} aria-label="Danh sách chunk">
          <h2 className={DETAIL_CARD_TITLE}>Danh sách chunk</h2>
          <ul className="space-y-2">
            {chunks.map((chunk) => (
              <ChunkCard key={chunk.id} chunk={chunk} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
