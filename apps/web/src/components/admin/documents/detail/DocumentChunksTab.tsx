"use client";

import React, { useMemo, useState } from "react";
import { ExternalLink, Merge, Pencil, Play, Scissors, Search, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { DocumentPipelineDetails, PipelineChunk, PipelineChunkStatus } from "@/types/documentPipeline";
import { matchesVietnameseSearch } from "@/lib/vietnamese";
import { removeVietnameseAccents } from "@/lib/vietnameseText";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "./detailStyles";
import { PipelineUnavailable } from "./PipelineUnavailable";

interface DocumentChunksTabProps {
  pipeline: DocumentPipelineDetails | null;
  documentTitle: string;
  categoryName: string;
  /** Chunk to open first, e.g. when coming from a page of the extracted content. */
  focusChunkId?: string | null;
  /** Opens the original file at a page. */
  onOpenPage: (page: number) => void;
}

const CHUNK_STATUS_META: Record<PipelineChunkStatus, { label: string; tone: string }> = {
  indexed: {
    label: "Indexed",
    tone: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/40",
  },
  merge_suggested: {
    label: "Nên gộp",
    tone: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700",
  },
  needs_review: {
    label: "Cần đối chiếu",
    tone: "bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/40",
  },
};

type ChunkFilter = "all" | "warnings";

/** "284/QĐ-ĐHĐL" → "284-QD-DHDL", the prefix of the chunk ids in the vector store. */
function chunkKeyPrefix(docNumber: string): string {
  return removeVietnameseAccents(docNumber).replace(/\//g, "-").toUpperCase();
}

function chunkPayload(pipeline: DocumentPipelineDetails, chunk: PipelineChunk, categoryName: string): string {
  const version = pipeline.versions.find((item) => item.isCurrent)?.label ?? "v1";
  return JSON.stringify(
    {
      chunk_id: `${chunkKeyPrefix(pipeline.facts.docNumber)}_${version}_c${chunk.id}`,
      doc_number: pipeline.facts.docNumber,
      doc_type: pipeline.facts.docType,
      category: categoryName,
      section_path: chunk.path.split(" › "),
      page: chunk.page,
      audience: pipeline.facts.audience,
      validity: pipeline.facts.validity,
      visibility: pipeline.facts.visibility,
      version,
    },
    null,
    2
  );
}

export function DocumentChunksTab({
  pipeline,
  documentTitle,
  categoryName,
  focusChunkId,
  onOpenPage,
}: DocumentChunksTabProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ChunkFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(focusChunkId ?? null);

  const chunks = useMemo(
    () =>
      (pipeline?.chunks ?? []).filter(
        (chunk) =>
          (filter === "all" || chunk.status !== "indexed") &&
          (!query.trim() ||
            matchesVietnameseSearch(`${chunk.path} ${chunk.text} trang ${chunk.page} #${chunk.id}`, query))
      ),
    [pipeline, filter, query]
  );

  if (!pipeline) {
    return <PipelineUnavailable title="Chưa có chunk nào được tạo" />;
  }
  if (pipeline.chunks.length === 0) {
    return (
      <PipelineUnavailable
        title="Chưa có chunk nào được tạo"
        description="Chunk được tạo ở bước Phân đoạn; tài liệu này chưa chạy tới bước đó."
      />
    );
  }

  const totalChunks = pipeline.insights?.chunks.count ?? pipeline.chunks.length;
  const selected = chunks.find((chunk) => chunk.id === selectedId) ?? chunks[0] ?? null;
  const shortCount = pipeline.chunks.filter((chunk) => chunk.status === "merge_suggested").length;
  const reviewCount = pipeline.chunks.filter((chunk) => chunk.status === "needs_review").length;
  const contextHeader = selected
    ? `[${documentTitle} · ${selected.path.split(" › ").slice(0, 2).join(" › ")}]`
    : "";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
        <section className={`${DETAIL_CARD} p-4 space-y-3`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={DETAIL_CARD_TITLE}>Chunk</h2>
            <span className="px-2 py-px rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {totalChunks}
            </span>
            {shortCount > 0 && (
              <span className="px-2 py-px rounded-full border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {shortCount} chunk quá ngắn
              </span>
            )}
            {reviewCount > 0 && (
              <span className="px-2 py-px rounded-full border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                {reviewCount} cần đối chiếu
              </span>
            )}
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Từ khóa, Điều, số trang…"
              aria-label="Tìm chunk"
              className="w-full h-10 pl-9 pr-3 text-xs sm:text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5]"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as ChunkFilter)}
            aria-label="Lọc chunk"
            className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <option value="all">Tất cả mục</option>
            <option value="warnings">Chỉ chunk có cảnh báo</option>
          </select>
          <ul className="space-y-2 max-h-[560px] overflow-y-auto pr-0.5">
            {chunks.map((chunk) => {
              const isSelected = chunk.id === selected?.id;
              const meta = CHUNK_STATUS_META[chunk.status];
              return (
                <li key={chunk.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(chunk.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      "w-full text-left p-3 rounded-xl border space-y-1 transition-colors cursor-pointer",
                      isSelected
                        ? "border-[#0866F5] ring-1 ring-[#0866F5] bg-[#F0F5FD] dark:bg-blue-950/30"
                        : "border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#07164F] dark:text-white">#{chunk.id}</span>
                      <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        tr. {chunk.page} · {chunk.tokens} token
                      </span>
                      <span className={cn("ml-auto px-2 py-px rounded-full border text-[10px] font-semibold", meta.tone)}>
                        {meta.label}
                      </span>
                    </span>
                    <span className="block text-xs font-semibold text-[#0866F5] dark:text-blue-400">{chunk.path}</span>
                    <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] line-clamp-2">{chunk.text}</span>
                  </button>
                </li>
              );
            })}
            {chunks.length === 0 && (
              <li className="py-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">Không có chunk nào khớp.</li>
            )}
          </ul>
          <p className="text-[11px] text-[#94A3B8] dark:text-[#64748B]">
            Dữ liệu minh họa gồm {pipeline.chunks.length}/{totalChunks} chunk.
          </p>
        </section>

        {selected ? (
          <section className={`${DETAIL_CARD} overflow-hidden min-w-0`}>
            <div className="flex flex-wrap items-start gap-3 p-4 sm:px-5 border-b border-[#E3ECF8] dark:border-[#1E3250]">
              <div className="min-w-0 flex-1">
                <h2 className={DETAIL_CARD_TITLE}>
                  Chunk #{selected.id} · {selected.path}
                </h2>
                <p className={`${DETAIL_MUTED} font-mono`}>
                  {chunkKeyPrefix(pipeline.facts.docNumber)}_c{selected.id} · trang {selected.page} · {selected.tokens} token
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { icon: Pencil, label: "Sửa nội dung" },
                  { icon: Scissors, label: "Tách" },
                  { icon: Merge, label: "Gộp với chunk sau" },
                ].map(({ icon: Icon, label }) => (
                  <button key={label} type="button" disabled title="Cần API pipeline" className={`${DETAIL_SECONDARY_BUTTON} h-8`}>
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled
                  title="Cần API pipeline"
                  className={`${DETAIL_SECONDARY_BUTTON} h-8 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/50`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Loại khỏi index
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Nội dung đưa vào embedding</p>
                <div className="rounded-xl bg-slate-50 dark:bg-[#071328]/60 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {pipeline.config.chunking.contextHeader && (
                    <span className="block mb-1.5 font-semibold text-violet-600 dark:text-violet-400">{contextHeader}</span>
                  )}
                  {selected.text}
                </div>
                {pipeline.config.chunking.contextHeader && (
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Dòng tím là tiêu đề ngữ cảnh tự gắn để chunk vẫn rõ nghĩa khi đứng riêng.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">Payload vector</p>
                <pre className="max-h-64 overflow-auto rounded-xl bg-[#07164F] dark:bg-[#020817] p-4 font-mono text-xs leading-relaxed text-blue-50">
                  {chunkPayload(pipeline, selected, categoryName)}
                </pre>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>
                  Model <strong className="font-semibold text-slate-700 dark:text-slate-200">{pipeline.config.embedding.model}</strong>
                </span>
                <span>
                  Được trích dẫn{" "}
                  <strong className="font-semibold text-slate-700 dark:text-slate-200">{selected.citations30d} lần / 30 ngày</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onOpenPage(selected.page)}
                  className="ml-auto inline-flex items-center gap-1 font-semibold text-[#0866F5] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Mở trang {selected.page} trong tài liệu
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div className={`${DETAIL_CARD} py-16 text-center text-xs text-[#64748B] dark:text-[#94A3B8]`}>
            Chọn một chunk để xem nội dung.
          </div>
        )}
      </div>

      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className={DETAIL_CARD_TITLE}>Kiểm thử truy xuất</h2>
            <p className={DETAIL_MUTED}>Đặt câu hỏi như sinh viên để xem chunk nào được lấy và với điểm bao nhiêu.</p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
            Kết quả mẫu · chưa có API truy xuất
          </span>
        </div>
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex-[1_1_320px] space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Câu hỏi kiểm thử</span>
            <input
              type="text"
              readOnly
              value={pipeline.retrievalSample.question}
              className="w-full h-10 px-3 text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-slate-50 dark:bg-[#071328] text-slate-800 dark:text-slate-200"
            />
          </label>
          <button
            type="button"
            disabled
            title="Cần API truy xuất"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#0866F5] text-white text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Play className="w-3.5 h-3.5" />
            Chạy thử
          </button>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {pipeline.retrievalSample.results.map((result) => (
            <li key={result.rank}>
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setQuery("");
                  setSelectedId(result.chunkId);
                }}
                className="w-full h-full text-left p-3.5 rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] hover:border-blue-200 dark:hover:border-blue-900 space-y-1.5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-[#07164F] dark:text-white">Hạng {result.rank}</span>
                  <span className="font-mono text-[#64748B] dark:text-[#94A3B8]">
                    #{result.chunkId} · tr. {result.page}
                  </span>
                  <span
                    className={cn(
                      "ml-auto px-2 py-px rounded-full font-mono font-bold",
                      result.score >= 0.8
                        ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400"
                        : "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400"
                    )}
                  >
                    {result.score.toFixed(2)}
                  </span>
                </span>
                <span className="block text-xs font-semibold text-[#0866F5] dark:text-blue-400">{result.path}</span>
                <span className="block text-xs text-[#64748B] dark:text-[#94A3B8]">{result.excerpt}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Kết quả có hợp lý không?</span>
          <button type="button" disabled title="Cần API đánh giá" className={`${DETAIL_SECONDARY_BUTTON} h-8`}>
            <ThumbsUp className="w-3.5 h-3.5" />
            Đúng — lưu thành ca kiểm thử
          </button>
          <button type="button" disabled title="Cần API đánh giá" className={`${DETAIL_SECONDARY_BUTTON} h-8`}>
            <ThumbsDown className="w-3.5 h-3.5" />
            Sai — đánh dấu chunk đúng
          </button>
          <span className="text-[#94A3B8] dark:text-[#64748B]">Ca kiểm thử được dùng lại ở mục Kiểm thử &amp; Đánh giá RAG.</span>
        </div>
      </section>
    </div>
  );
}
