/**
 * The ADMIN's review of a document, on one screen: the text next to the original, the chunks it
 * gives (cut by the EPU corpus rules on the server), and what the document is (number, date,
 * kind, validity, cohorts, the documents it replaces). API shapes of
 * /api/v1/knowledge-documents/{id}/review and their UI mapping.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { formatDateTime } from "./adminUsers.ts";
import type { DocumentValidityValue, ExtractionStatus, IndexStatus, ReviewStatus } from "../types/knowledgeDocument.ts";

export type SectionDecision = "keep" | "exclude";
export type DocumentKind = "regulation" | "guide" | "form";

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

export interface ApiDocumentInfo {
  doc_type: DocumentKind | null;
  issuing_number: string | null;
  doc_code: string | null;
  issued_on: string | null;
  validity: DocumentValidityValue;
  validity_note: string | null;
  cohort_from: number | null;
  cohort_to: number | null;
}

export interface ApiDocumentRef {
  id: string;
  title: string;
  doc_code: string | null;
  validity: DocumentValidityValue;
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
  info: ApiDocumentInfo;
  supersedes: ApiDocumentRef[];
}

export interface ReviewSection {
  id: string;
  no: number;
  heading: string;
  /** "Chương I › Điều 1. …" (parents included). */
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

/** review: waiting for the ADMIN; published: indexing, indexed or index failed. */
export type ReviewStep = "waiting" | "review" | "indexing" | "indexed" | "index_failed" | "rejected";

export interface DocumentRef {
  id: string;
  title: string;
  docCode: string | null;
}

/** The review form: strings for the inputs, "" when empty. */
export interface DocumentInfoForm {
  docType: DocumentKind | "";
  issuingNumber: string;
  /** yyyy-mm-dd (input type=date). */
  issuedOn: string;
  validity: DocumentValidityValue;
  validityNote: string;
  /** "18" for D18. */
  cohortFrom: string;
  cohortTo: string;
  supersedes: DocumentRef[];
}

export interface DocumentReview {
  documentId: string;
  versionId: string;
  versionNo: number;
  reviewStatus: ReviewStatus;
  indexStatus: IndexStatus;
  extractionStatus: ExtractionStatus;
  step: ReviewStep;
  /** Text the editor starts from: the ADMIN's saved edit, else the draft. */
  markdown: string;
  hasSavedEdit: boolean;
  /** The chunks of the last publication, with the ADMIN's keep/exclude. */
  sections: ReviewSection[];
  events: ReviewEvent[];
  chunkCount: number;
  info: DocumentInfoForm;
}

const EVENT_LABELS: Record<string, string> = {
  "extraction:save": "Lưu chỉnh sửa nội dung",
  "extraction:approve": "Duyệt nội dung (cách duyệt cũ)",
  "extraction:reject": "Từ chối bản trích xuất",
  "curation:approve": "Duyệt và đưa vào kho",
  "curation:reject": "Mở lại để chỉnh sửa",
};

export const DOC_KIND_LABELS: Record<DocumentKind, string> = {
  regulation: "Quy định, quy chế, quyết định",
  guide: "Hướng dẫn",
  form: "Biểu mẫu",
};

export const VALIDITY_LABELS: Record<DocumentValidityValue, string> = {
  in_force: "Đang áp dụng",
  transitional: "Chỉ áp dụng cho một số khóa",
  to_verify: "Cần đối chiếu văn bản mới",
  superseded: "Hết hiệu lực",
};

/** How the server recognised the structure (crawldataepu `dang`). */
export const STRUCTURE_LABELS: Record<string, string> = {
  theo_dieu: "Theo Chương / Điều",
  theo_de_muc: "Theo đề mục",
  theo_buoc: "Theo bước hướng dẫn",
  bieu_mau: "Biểu mẫu",
  tu_do: "Không rõ cấu trúc (cắt theo trang)",
};

export function reviewStep(api: Pick<ApiReview, "review_status" | "index_status">): ReviewStep {
  switch (api.review_status) {
    case "needs_extraction_review":
    case "needs_curation_review":
      return "review";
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

export function toInfoForm(info: ApiDocumentInfo, supersedes: ApiDocumentRef[] = []): DocumentInfoForm {
  return {
    docType: info.doc_type ?? "",
    issuingNumber: info.issuing_number ?? "",
    issuedOn: info.issued_on ?? "",
    validity: info.validity,
    validityNote: info.validity_note ?? "",
    cohortFrom: info.cohort_from === null ? "" : String(info.cohort_from),
    cohortTo: info.cohort_to === null ? "" : String(info.cohort_to),
    supersedes: supersedes.map((d) => ({ id: d.id, title: d.title, docCode: d.doc_code })),
  };
}

/** "D18", "18" or "k18" → 18; "" → null; anything else → NaN (refused by `infoProblems`). */
export function parseCohort(value: string): number | null {
  const text = value.trim().replace(/^[dDkK]/, "");
  if (!text) return null;
  return /^\d{1,2}$/.test(text) ? Number(text) : Number.NaN;
}

/** The form as the API takes it. */
export function toApiInfo(form: DocumentInfoForm) {
  return {
    doc_type: form.docType || null,
    issuing_number: form.issuingNumber.trim() || null,
    issued_on: form.issuedOn || null,
    validity: form.validity,
    validity_note: form.validityNote.trim() || null,
    cohort_from: parseCohort(form.cohortFrom),
    cohort_to: parseCohort(form.cohortTo),
    supersedes: form.supersedes.map((d) => d.id),
  };
}

const NUMBER = /^\s*\d{1,5}\s*\/\s*[A-Za-zĐđ]{1,5}/;

/** What stops the publication, in Vietnamese (the server checks the same). */
export function infoProblems(form: DocumentInfoForm): string[] {
  const problems: string[] = [];
  if (form.issuingNumber.trim() && !NUMBER.test(form.issuingNumber)) problems.push("Số hiệu cần có dạng 1835/QĐ-ĐHĐL.");
  const from = parseCohort(form.cohortFrom);
  const to = parseCohort(form.cohortTo);
  if (Number.isNaN(from) || Number.isNaN(to)) problems.push("Khóa áp dụng ghi dạng D18 hoặc 18.");
  else if (from !== null && to !== null && from > to) problems.push("Khóa bắt đầu phải nhỏ hơn hoặc bằng khóa kết thúc.");
  if (form.supersedes.length > 0 && !form.issuingNumber.trim()) problems.push("Cần số hiệu văn bản để ghi văn bản bị thay thế.");
  return problems;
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
    info: toInfoForm(api.info, api.supersedes),
  };
}

// --- chunk preview --------------------------------------------------------------------------

export interface ApiPreviewChunk {
  position: number;
  label: string;
  heading_path: string;
  body: string;
  text: string;
  page_from: number | null;
  page_to: number | null;
  char_count: number;
  excluded: boolean;
}

export interface ApiReviewPreview {
  structure: string;
  chunks: ApiPreviewChunk[];
  suggested: ApiDocumentInfo;
}

export interface PreviewChunk {
  position: number;
  /** "Chương I › Điều 1. …", "(Phần mở đầu)" when the text comes before any heading. */
  path: string;
  body: string;
  /** What is embedded and searched: title and number, validity note, heading path, body. */
  text: string;
  pageFrom: number | null;
  /** "Trang 3" or "Trang 3–4", null for a file without pages. */
  pages: string | null;
  charCount: number;
  excluded: boolean;
}

export interface ReviewPreview {
  structure: string;
  structureLabel: string;
  chunks: PreviewChunk[];
  /** Read from the first pages, for the empty fields of the form. */
  suggested: DocumentInfoForm;
}

function pagesLabel(from: number | null, to: number | null): string | null {
  if (from === null) return null;
  return to === null || to === from ? `Trang ${from}` : `Trang ${from}–${to}`;
}

export function toReviewPreview(api: ApiReviewPreview): ReviewPreview {
  return {
    structure: api.structure,
    structureLabel: STRUCTURE_LABELS[api.structure] ?? api.structure,
    chunks: api.chunks.map((c) => ({
      position: c.position,
      path: c.heading_path || "(Phần mở đầu)",
      body: c.body,
      text: c.text,
      pageFrom: c.page_from,
      pages: pagesLabel(c.page_from, c.page_to),
      charCount: c.char_count,
      excluded: c.excluded,
    })),
    suggested: toInfoForm(api.suggested),
  };
}

/** Empty fields of the form filled from the suggestion (the ADMIN's values are never replaced). */
export function withSuggestion(form: DocumentInfoForm, suggested: DocumentInfoForm): DocumentInfoForm {
  return {
    ...form,
    docType: form.docType || suggested.docType,
    issuingNumber: form.issuingNumber || suggested.issuingNumber,
    issuedOn: form.issuedOn || suggested.issuedOn,
  };
}

/** Page markers of the draft: "<!-- page: 3 -->" → 3, in order. */
export function draftPages(markdown: string): number[] {
  return [...markdown.matchAll(/^<!--\s*page:\s*(\d+)[^>]*-->\s*$/gm)].map((m) => Number(m[1]));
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
