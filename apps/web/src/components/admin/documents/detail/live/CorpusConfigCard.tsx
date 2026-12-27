"use client";

import React from "react";
import { KnowledgeDocument } from "@/types/knowledgeDocument";
import { CORPUS_EXTRACTION_LABELS, PipelineVersion, STRUCTURE_KIND_TEXT } from "@/lib/ingestion";
import { DETAIL_CARD, DETAIL_CARD_TITLE, DETAIL_MUTED } from "../detailStyles";

interface CorpusConfigCardProps {
  document: KnowledgeDocument;
  version: PipelineVersion | null | undefined;
}

const VALIDITY_RULE: Record<string, string> = {
  in_force: "Còn hiệu lực: được tìm kiếm cho mọi câu hỏi.",
  transitional: "Chuyển tiếp: chỉ dùng cho khóa áp dụng của văn bản.",
  to_verify: "Cần kiểm tra: được tìm nhưng xếp thấp hơn (× 0,8), câu trả lời kèm lưu ý.",
  superseded: "Hết hiệu lực: không có vector, không bao giờ được tìm.",
};

/** The settings an imported EPU document was processed and is searched with. */
export function CorpusConfigCard({ document, version }: CorpusConfigCardProps) {
  const provenance = version?.provenance;
  const meta = document.meta;
  const structure = provenance?.structureKind ? STRUCTURE_KIND_TEXT[provenance.structureKind] : undefined;
  const cohort =
    meta?.cohortFrom !== undefined || meta?.cohortTo !== undefined
      ? !meta?.cohortFrom
        ? `Khóa D${meta?.cohortTo} trở về trước`
        : meta.cohortTo === undefined || meta.cohortTo >= 99
          ? `Từ khóa D${meta.cohortFrom}`
          : `Khóa D${meta.cohortFrom}–D${meta.cohortTo}`
      : "Mọi khóa";
  const rows: [string, string][] = [
    ["Nguồn", "Kho văn bản EPU (crawldataepu), nhập bằng npm run import:epu-corpus"],
    ["Trích chữ", provenance ? CORPUS_EXTRACTION_LABELS[provenance.extraction] : "—"],
    ["Cắt đoạn", structure ? `${structure.label}. ${structure.rule}` : "Theo trang"],
    ["Số đoạn", String(meta?.chunkCount || provenance?.chunkCount || 0)],
    [
      "Embedding",
      meta?.validity === "superseded"
        ? "Không tạo (văn bản hết hiệu lực)"
        : "BAAI/bge-m3 · 1024 chiều · vector [CLS] chuẩn hóa, lấy từ data/index/chunks.npy",
    ],
    ["Từ khóa", "BM25 trên bảng chunk_terms: từ và cặp từ, có dấu và không dấu, từ điển viết tắt"],
    ["Hiệu lực", VALIDITY_RULE[meta?.validity ?? "in_force"]],
    ["Khóa áp dụng", cohort],
  ];
  return (
    <section className={`${DETAIL_CARD} p-5 sm:p-6 space-y-4`}>
      <div className="space-y-1">
        <h2 className={DETAIL_CARD_TITLE}>Cấu hình xử lý</h2>
        <p className={DETAIL_MUTED}>
          Văn bản kho EPU không chạy pipeline của hệ thống; đây là cách nó đã được xử lý và cách chat tìm kiếm nó.
        </p>
      </div>
      <dl className="divide-y divide-[#E3ECF8] dark:divide-[#1E3250] rounded-xl border border-[#E3ECF8] dark:border-[#1E3250]">
        {rows.map(([label, value]) => (
          <div key={label} className="grid grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)] gap-1 sm:gap-4 px-4 py-2.5">
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-[#94A3B8]">{label}</dt>
            <dd className="text-xs text-slate-700 dark:text-slate-300">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
