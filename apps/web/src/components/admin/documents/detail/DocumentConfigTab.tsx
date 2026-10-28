"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, Info, RotateCcw, RotateCw } from "lucide-react";
import { ChunkStrategy, DocumentPipelineDetails, PipelineConfig } from "@/types/documentPipeline";
import { cn } from "@/lib/utils";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED, DETAIL_SECONDARY_BUTTON } from "./detailStyles";
import { PipelineUnavailable } from "./PipelineUnavailable";

interface DocumentConfigTabProps {
  pipeline: DocumentPipelineDetails | null;
}

type Chunking = PipelineConfig["chunking"];
type Extraction = PipelineConfig["extraction"];
type NumberField = "maxTokens" | "overlap" | "minMergeTokens";

const STRATEGIES: { id: ChunkStrategy; title: string; note: string }[] = [
  {
    id: "structure",
    title: "Theo cấu trúc văn bản",
    note: "Tách theo Chương → Điều → Khoản; chỉ chia nhỏ tiếp khi một Khoản vượt giới hạn token. Phù hợp quy định, quy chế.",
  },
  {
    id: "recursive",
    title: "Recursive theo token",
    note: "RecursiveCharacterTextSplitter, đếm bằng tiktoken cl100k_base. Phù hợp thông báo ngắn, văn bản tự do.",
  },
  { id: "page", title: "Mỗi trang một chunk", note: "Cho slide, biểu mẫu, bảng biểu dạng trang." },
];

const NUMBER_FIELDS: { id: NumberField; label: string }[] = [
  { id: "maxTokens", label: "Giới hạn tối đa (token)" },
  { id: "overlap", label: "Overlap (token)" },
  { id: "minMergeTokens", label: "Gộp đoạn ngắn hơn (token)" },
];

const EXTRACTION_FLAGS: { id: "ocrFallback" | "markdownTables" | "stripHeaders" | "unicodeNfc"; label: string }[] = [
  { id: "ocrFallback", label: "Bật OCR dự phòng" },
  { id: "markdownTables", label: "Giữ bảng dạng Markdown" },
  { id: "stripHeaders", label: "Bỏ header/footer lặp lại" },
  { id: "unicodeNfc", label: "Chuẩn hoá Unicode NFC" },
];

const FIELD_LABELS: Record<string, string> = {
  strategy: "Chiến lược phân đoạn",
  maxTokens: "Giới hạn token",
  overlap: "Overlap",
  minMergeTokens: "Gộp đoạn ngắn",
  tokenizer: "Tokenizer",
  contextHeader: "Tiêu đề ngữ cảnh",
  parser: "Parser PDF",
  ocrThreshold: "Ngưỡng OCR",
  ocrLanguage: "Ngôn ngữ OCR",
  ocrFallback: "OCR dự phòng",
  markdownTables: "Bảng Markdown",
  stripHeaders: "Bỏ header/footer",
  unicodeNfc: "Unicode NFC",
};

const INPUT_CLASS =
  "w-full h-10 px-3 text-sm rounded-xl border border-[#E3ECF8] dark:border-slate-700 bg-white dark:bg-[#071328] text-[#07164F] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0866F5]/30 focus:border-[#0866F5]";
const LABEL_CLASS = "block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5";

function display(value: unknown): string {
  if (typeof value === "boolean") return value ? "bật" : "tắt";
  return String(value);
}

function diff<T extends object>(saved: T, edited: T): { field: string; from: unknown; to: unknown }[] {
  return (Object.keys(saved) as (keyof T)[])
    .filter((key) => saved[key] !== edited[key])
    .map((key) => ({ field: String(key), from: saved[key], to: edited[key] }));
}

export function DocumentConfigTab({ pipeline }: DocumentConfigTabProps) {
  const config = pipeline?.config;
  const [chunking, setChunking] = useState<Chunking | undefined>(config?.chunking);
  const [extraction, setExtraction] = useState<Extraction | undefined>(config?.extraction);

  const changes = useMemo(() => {
    if (!config || !chunking || !extraction) return { chunking: [], extraction: [] };
    return { chunking: diff(config.chunking, chunking), extraction: diff(config.extraction, extraction) };
  }, [config, chunking, extraction]);

  if (!pipeline || !config || !chunking || !extraction) {
    return <PipelineUnavailable title="Chưa có cấu hình pipeline" />;
  }

  const allChanges = [...changes.chunking, ...changes.extraction];
  // Extraction settings need the text again; chunk settings can start from the chunking stage.
  const restartStage = changes.extraction.length > 0 ? "Trích xuất" : "Phân đoạn";
  const setNumber = (field: NumberField, value: string) =>
    setChunking({ ...chunking, [field]: Number(value) || 0 });
  const restoreDefaults = () => {
    const next = { ...chunking };
    for (const [field, value] of Object.entries(config.overrides) as [NumberField, number][]) next[field] = value;
    setChunking(next);
  };
  const resetEdits = () => {
    setChunking(config.chunking);
    setExtraction(config.extraction);
  };

  return (
    <div className="space-y-6 pb-2">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 rounded-2xl border border-blue-100 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-950/20">
        <Info className="w-4 h-4 shrink-0 text-[#0866F5]" />
        <div className="min-w-0 flex-1 text-xs">
          <p className="font-semibold text-[#07164F] dark:text-white">Cấu hình {config.version} · ghi đè cho tài liệu này</p>
          <p className="text-slate-600 dark:text-slate-300">
            Mặc định kế thừa từ danh mục <strong className="font-semibold">{config.inheritedFrom}</strong>. Trường có nhãn
            “Đã ghi đè” khác với mặc định.
          </p>
        </div>
        <button type="button" onClick={restoreDefaults} className={DETAIL_SECONDARY_BUTTON}>
          <RotateCcw className="w-3.5 h-3.5" />
          Khôi phục mặc định danh mục
        </button>
      </div>

      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-5`}>
        <h2 className={DETAIL_CARD_TITLE}>1 · Phân đoạn (chunking)</h2>
        <div role="radiogroup" aria-label="Chiến lược phân đoạn" className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {STRATEGIES.map((strategy) => {
            const isSelected = chunking.strategy === strategy.id;
            return (
              <label
                key={strategy.id}
                className={cn(
                  "flex items-start gap-2.5 p-3.5 rounded-xl border cursor-pointer transition-colors",
                  isSelected
                    ? "border-[#0866F5] ring-1 ring-[#0866F5] bg-[#F0F5FD] dark:bg-blue-950/30"
                    : "border-[#E3ECF8] dark:border-[#1E3250] hover:bg-slate-50 dark:hover:bg-slate-800/40"
                )}
              >
                <input
                  type="radio"
                  name="chunk-strategy"
                  checked={isSelected}
                  onChange={() => setChunking({ ...chunking, strategy: strategy.id })}
                  className="mt-0.5 accent-[#0866F5]"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-semibold text-[#07164F] dark:text-white">{strategy.title}</span>
                  <span className="block text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">{strategy.note}</span>
                </span>
              </label>
            );
          })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {NUMBER_FIELDS.map((field) => {
            const defaultValue = config.overrides[field.id];
            const isOverridden = defaultValue !== undefined && chunking[field.id] !== defaultValue;
            return (
              <div key={field.id}>
                <label htmlFor={`config-${field.id}`} className={`${LABEL_CLASS} flex flex-wrap items-center gap-1.5`}>
                  {field.label}
                  {isOverridden && (
                    <span className="px-1.5 py-px rounded-md bg-violet-50 dark:bg-violet-950/40 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                      Đã ghi đè · mặc định {defaultValue}
                    </span>
                  )}
                </label>
                <input
                  id={`config-${field.id}`}
                  type="number"
                  min={0}
                  value={chunking[field.id]}
                  onChange={(e) => setNumber(field.id, e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            );
          })}
          <div>
            <label htmlFor="config-tokenizer" className={LABEL_CLASS}>
              Tokenizer
            </label>
            <select
              id="config-tokenizer"
              value={chunking.tokenizer}
              onChange={(e) => setChunking({ ...chunking, tokenizer: e.target.value })}
              className={`${INPUT_CLASS} cursor-pointer`}
            >
              <option>tiktoken · cl100k_base</option>
              <option>tiktoken · o200k_base</option>
            </select>
          </div>
        </div>
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={chunking.contextHeader}
            onChange={(e) => setChunking({ ...chunking, contextHeader: e.target.checked })}
            className="mt-0.5 w-4 h-4 accent-[#0866F5]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#07164F] dark:text-white">Gắn tiêu đề ngữ cảnh vào đầu mỗi chunk</span>
            <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Ví dụ: “[Quy định miễn giảm học phí · Chương II › Điều 8]”
            </span>
          </span>
        </label>
      </section>

      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-5`}>
        <h2 className={DETAIL_CARD_TITLE}>2 · Trích xuất &amp; làm sạch</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="config-parser" className={LABEL_CLASS}>
              Parser PDF
            </label>
            <select
              id="config-parser"
              value={extraction.parser}
              onChange={(e) => setExtraction({ ...extraction, parser: e.target.value })}
              className={`${INPUT_CLASS} cursor-pointer`}
            >
              <option>PyMuPDF</option>
              <option>pdfplumber</option>
              <option>Unstructured</option>
            </select>
          </div>
          <div>
            <label htmlFor="config-ocr-threshold" className={LABEL_CLASS}>
              OCR khi text layer dưới (%)
            </label>
            <input
              id="config-ocr-threshold"
              type="number"
              min={0}
              max={100}
              value={extraction.ocrThreshold}
              onChange={(e) => setExtraction({ ...extraction, ocrThreshold: Number(e.target.value) || 0 })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="config-ocr-language" className={LABEL_CLASS}>
              Ngôn ngữ OCR
            </label>
            <select
              id="config-ocr-language"
              value={extraction.ocrLanguage}
              onChange={(e) => setExtraction({ ...extraction, ocrLanguage: e.target.value })}
              className={`${INPUT_CLASS} cursor-pointer`}
            >
              <option>Tiếng Việt (vie)</option>
              <option>vie + eng</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          {EXTRACTION_FLAGS.map((flag) => (
            <label key={flag.id} className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={extraction[flag.id]}
                onChange={(e) => setExtraction({ ...extraction, [flag.id]: e.target.checked })}
                className="w-4 h-4 accent-[#0866F5]"
              />
              {flag.label}
            </label>
          ))}
        </div>
      </section>

      <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className={DETAIL_CARD_TITLE}>3 · Embedding &amp; chỉ mục</h2>
          <span className={DETAIL_MUTED}>Cấp collection · chỉ xem</span>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            ["Model", config.embedding.model],
            ["Số chiều", String(config.embedding.dimensions)],
            ["Collection", config.embedding.collection],
            ["Chỉ mục", config.embedding.index],
          ].map(([term, value]) => (
            <div key={term} className="p-3 rounded-xl bg-slate-50 dark:bg-[#071328]/60">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">{term}</dt>
              <dd className="mt-0.5 font-mono text-sm text-[#07164F] dark:text-slate-100 break-all">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={DETAIL_MUTED}>
          Đổi model cần embedding lại toàn bộ collection — thực hiện tại{" "}
          <Link href="/admin/ai-config" className="font-semibold text-[#0866F5] dark:text-blue-400 hover:underline">
            Cấu hình AI
          </Link>
          , không đổi riêng cho từng tài liệu.
        </p>
      </section>

      {allChanges.length > 0 && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-3 px-5 py-3.5 rounded-2xl border border-[#0866F5]/30 bg-white/95 dark:bg-[#0A1730]/95 backdrop-blur shadow-xl">
          <div className="min-w-0 flex-1 text-xs">
            <p className="font-semibold text-[#07164F] dark:text-white">
              {allChanges.length} thay đổi chưa lưu ·{" "}
              {allChanges
                .map((change) => `${FIELD_LABELS[change.field] ?? change.field} ${display(change.from)} → ${display(change.to)}`)
                .join(", ")}
            </p>
            <p className="text-[#64748B] dark:text-[#94A3B8]">
              Chạy lại từ bước <strong className="font-semibold">{restartStage}</strong>
              {restartStage === "Phân đoạn" && " (bỏ qua Trích xuất)"} · vector hiện tại vẫn phục vụ đến khi lần chạy mới xong.
            </p>
          </div>
          <button type="button" onClick={resetEdits} className={DETAIL_SECONDARY_BUTTON}>
            Huỷ
          </button>
          <button type="button" disabled title="Cần API pipeline" className={DETAIL_SECONDARY_BUTTON}>
            <Eye className="w-3.5 h-3.5" />
            Xem trước chunk
          </button>
          <button
            type="button"
            disabled
            title="Cần API pipeline"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#0866F5] text-white text-xs font-semibold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Lưu &amp; chạy lại
          </button>
        </div>
      )}
    </div>
  );
}
