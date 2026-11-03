/**
 * ADMIN reviews of a document (HITL 1: extraction, HITL 2: curation) and its index:
 * API shapes of /api/v1/knowledge-documents/{id}/review and their UI mapping.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { formatDateTime } from "./adminUsers.ts";
import type { ExtractionStatus, IndexStatus, ReviewStatus } from "../types/knowledgeDocument.ts";

export type SectionDecision = "keep" | "exclude";

export interface ApiReviewEvent {
  stage: "extraction" | "curation";
  action: "save" | "approve" | "reject";
  note: string | null;
  chars_before: number | null;
  chars_after: number | null;
  actor: { id: string; full_name: string } | null;
  created_at: string;
}

export interface ApiSection {
  id: string;
  section_no: number;
  heading: string;
  level: number;
  parents: string[];
  content: string;
  source_pages: number[];
  char_count: number;
  decision: SectionDecision;
  decided_at: string | null;
}

export interface ApiReview {
  document_id: string;
  version_id: string;
  version_no: number;
  extraction_status: ExtractionStatus;
  review_status: ReviewStatus;
  index_status: IndexStatus;
  extracted_markdown: string | null;
  reviewed_markdown: string | null;
  sections: ApiSection[];
  events: ApiReviewEvent[];
  chunk_count: number;
}

export interface ReviewSection {
  id: string;
  no: number;
  heading: string;
  /** "Học bổng › Điều kiện" (parents included). */
  path: string;
  content: string;
  pages: number[];
  charCount: number;
  decision: SectionDecision;
}

export interface ReviewEvent {
  label: string;
  note: string | null;
  actor: string | null;
  at: string;
  /** "+12 ký tự" for edits, null otherwise. */
  delta: string | null;
}

export type ReviewStep = "waiting" | "extraction" | "curation" | "indexing" | "indexed" | "index_failed" | "rejected";

export interface DocumentReview {
  documentId: string;
  versionId: string;
  versionNo: number;
  reviewStatus: ReviewStatus;
  indexStatus: IndexStatus;
  extractionStatus: ExtractionStatus;
  step: ReviewStep;
  /** Markdown the editor starts from: the ADMIN's saved edit, else the draft. */
  markdown: string;
  hasSavedEdit: boolean;
  sections: ReviewSection[];
  events: ReviewEvent[];
  chunkCount: number;
}

const EVENT_LABELS: Record<string, string> = {
  "extraction:save": "Lưu chỉnh sửa bản trích xuất",
  "extraction:approve": "Duyệt trích xuất",
  "extraction:reject": "Từ chối bản trích xuất",
  "curation:approve": "Duyệt sàng lọc, gửi index",
  "curation:reject": "Quay lại duyệt trích xuất",
};

export function reviewStep(api: Pick<ApiReview, "review_status" | "index_status">): ReviewStep {
  switch (api.review_status) {
    case "needs_extraction_review":
      return "extraction";
    case "needs_curation_review":
      return "curation";
    case "rejected":
      return "rejected";
    case "curation_approved":
      if (api.index_status === "indexed") return "indexed";
      if (api.index_status === "index_failed") return "index_failed";
      return "indexing";
    default:
      return "waiting";
  }
}

export function toDocumentReview(api: ApiReview): DocumentReview {
  return {
    documentId: api.document_id,
    versionId: api.version_id,
    versionNo: api.version_no,
    reviewStatus: api.review_status,
    indexStatus: api.index_status,
    extractionStatus: api.extraction_status,
    step: reviewStep(api),
    markdown: api.reviewed_markdown ?? api.extracted_markdown ?? "",
    hasSavedEdit: api.reviewed_markdown !== null,
    sections: api.sections.map((s) => ({
      id: s.id,
      no: s.section_no,
      heading: s.heading,
      path: [...s.parents, s.heading].filter(Boolean).join(" › ") || "(Phần mở đầu)",
      content: s.content,
      pages: s.source_pages,
      charCount: s.char_count,
      decision: s.decision,
    })),
    events: api.events.map((e) => {
      const delta =
        e.action === "save" && e.chars_before !== null && e.chars_after !== null
          ? `${e.chars_after - e.chars_before >= 0 ? "+" : ""}${(e.chars_after - e.chars_before).toLocaleString("vi-VN")} ký tự`
          : null;
      return {
        label: EVENT_LABELS[`${e.stage}:${e.action}`] ?? `${e.stage} ${e.action}`,
        note: e.note,
        actor: e.actor?.full_name ?? null,
        at: formatDateTime(e.created_at),
        delta,
      };
    }),
    chunkCount: api.chunk_count,
  };
}

/** Kept sections and their characters, for the HITL 2 summary. */
export function curationSummary(sections: ReviewSection[]): { kept: number; excluded: number; keptChars: number } {
  const kept = sections.filter((s) => s.decision === "keep");
  return {
    kept: kept.length,
    excluded: sections.length - kept.length,
    keptChars: kept.reduce((sum, s) => sum + s.charCount, 0),
  };
}

// --- chunks ("Chunk & Kiểm thử") ------------------------------------------------------------

export interface ApiChunk {
  id: string;
  chunk_no: number;
  heading_path: string;
  content: string;
  source_pages: number[];
  char_count: number;
  provider: string;
  model: string;
  dimensions: number;
  created_at: string;
  similarity: number | null;
}

export interface DocumentChunkView {
  id: string;
  no: number;
  headingPath: string;
  content: string;
  pages: number[];
  charCount: number;
  model: string;
  /** Cosine similarity 0..1 in search results, null in the plain list. */
  similarity: number | null;
}

export interface ChunkSearchResult {
  query: string;
  minSimilarity: number;
  results: DocumentChunkView[];
}

export function toChunkView(api: ApiChunk): DocumentChunkView {
  return {
    id: api.id,
    no: api.chunk_no,
    headingPath: api.heading_path,
    content: api.content,
    pages: api.source_pages,
    charCount: api.char_count,
    model: `${api.provider} · ${api.model} · ${api.dimensions} chiều`,
    similarity: api.similarity,
  };
}

/** "0,82" — similarity shown with a comma like other Vietnamese numbers. */
export function formatSimilarity(value: number): string {
  return value.toFixed(2).replace(".", ",");
}
