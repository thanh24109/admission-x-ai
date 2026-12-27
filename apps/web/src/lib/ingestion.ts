/**
 * Document pipeline (extraction) as shown on /admin/documents, /admin/documents/[id] and
 * /admin/documents/queue: API shapes, mapping and labels.
 *
 * API contract: apps/api/app/schemas/knowledge_documents.py (ExtractionOut, JobOut, VersionOut,
 * ProcessingQueue) and docs/ingestion/01-audit.md.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { formatDateTime, formatTime } from "./adminUsers.ts";
import type {
  DocumentPipelineState,
  ExtractionStatus,
  IndexStatus,
  KnowledgeDocumentFileType,
  ReviewStatus,
} from "../types/knowledgeDocument.ts";
import type { LifecycleStep } from "../types/documentPipeline.ts";

// --- API shapes -------------------------------------------------------------------------------

export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export type JobStage = "extract" | "vlm" | "curate_suggest" | "index" | "reindex";
export type PageKind = "text" | "scan" | "empty" | "image" | "document";
/** tesseract, transcribed, native: pages of the imported EPU corpus, read by crawldataepu. */
export type PageMethod =
  | "pymupdf"
  | "markitdown"
  | "docling"
  | "gemini"
  | "tesseract"
  | "transcribed"
  | "native"
  | "none";
export type PageStatus = "extracted" | "needs_vlm" | "skipped" | "failed";
/** How the ADMIN chose to extract a document (docs/ingestion/01-audit.md §6). */
export type ExtractionMode = "auto" | "parser_only" | "by_page" | "vlm";
/** Outcome of the pre-check of a page, before extraction. */
export type PageCategory =
  | "text"
  | "text_with_images"
  | "unreadable"
  | "scan"
  | "empty"
  | "image"
  | "document";

export interface ApiJobLogEntry {
  at: string;
  level: string;
  message: string;
}

export interface ApiJob {
  id: string;
  document_id: string;
  version_id: string | null;
  stage: JobStage;
  status: JobStatus;
  attempts: number;
  max_attempts: number;
  done: number | null;
  total: number | null;
  step: string | null;
  log: ApiJobLogEntry[];
  error_code: string | null;
  error: string | null;
  run_after: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface ApiVersion {
  id: string;
  version_no: number;
  extraction_status: ExtractionStatus;
  review_status: ReviewStatus;
  index_status: IndexStatus;
  page_count: number | null;
  warnings: { code: string; pages: number[]; count: number }[];
  mode: ExtractionMode | null;
  vlm_pages: number[];
  /** Where an imported version came from (Alembic 0021); {} for the web pipeline. */
  provenance?: Record<string, unknown>;
  created_by: { id: string; full_name: string } | null;
  created_at: string;
  updated_at: string;
}

export interface ApiPage {
  page_no: number;
  kind: PageKind;
  method: PageMethod;
  model: string | null;
  char_count: number;
  status: PageStatus;
  warnings: string[];
  confidence?: number | null;
  original_text?: string | null;
}

export interface ApiExtraction {
  version: ApiVersion;
  pages: ApiPage[];
  markdown: string | null;
}

export interface ApiExtractionPreview {
  page_count: number;
  max_pages: number;
  needs_confirmation: boolean;
  counts: Partial<Record<PageCategory, number>>;
  pages: { page_no: number; category: PageCategory }[];
  allowed_modes: ExtractionMode[];
  suggested_mode: ExtractionMode;
  suggested_vlm_pages: number[];
}

export interface ApiQueueJob extends ApiJob {
  document_title: string;
  file_type: KnowledgeDocumentFileType | null;
  version_no: number | null;
}

export interface ApiProcessingQueue {
  active: ApiQueueJob[];
  recent: ApiQueueJob[];
}

// --- UI shapes --------------------------------------------------------------------------------

export interface PipelineJob {
  id: string;
  documentId: string;
  status: JobStatus;
  stage: JobStage;
  attempts: number;
  maxAttempts: number;
  done: number | null;
  total: number | null;
  /** 0–100 once the page count is known. */
  percent: number | null;
  step: string | null;
  log: { time: string; level: string; message: string }[];
  error: string | null;
  errorCode: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  /** "Thử lại lúc 10:42" for a queued job waiting for its retry. */
  retryAt: string | null;
}

export interface PipelineVersion {
  id: string;
  versionNo: number;
  extractionStatus: ExtractionStatus;
  reviewStatus: ReviewStatus;
  indexStatus: IndexStatus;
  pageCount: number | null;
  warnings: { code: string; label: string; pages: number[] }[];
  mode: ExtractionMode | null;
  vlmPages: number[];
  /** Imported EPU versions only: how crawldataepu read and cut the document. */
  provenance: CorpusProvenance | null;
  createdBy: string | null;
  createdAt: string;
}

/** document_versions.provenance of a version imported from the EPU corpus. */
export interface CorpusProvenance {
  /** text = text layer of the file, ocr = Tesseract, transcribed = copied from the picture. */
  extraction: "text" | "ocr" | "transcribed";
  ocrConf: number | null;
  structureKind: string | null;
  chunkCount: number;
  /** dd/mm/yyyy */
  postedOn: string | null;
  sourceUrl: string | null;
  originalFileUrl: string | null;
  pages: {
    total: number;
    byMethod: Partial<Record<PageMethod, number>>;
    kept: number;
    corrected: number;
    wordsCorrected: number;
    linesDropped: number;
  };
}

export interface ExtractionPreview {
  pageCount: number;
  maxPages: number;
  needsConfirmation: boolean;
  counts: Partial<Record<PageCategory, number>>;
  /** Page numbers per category, e.g. scan → [3, 4, 5]. */
  pagesByCategory: Partial<Record<PageCategory, number[]>>;
  allowedModes: ExtractionMode[];
  suggestedMode: ExtractionMode;
  suggestedVlmPages: number[];
}

export interface PipelinePage {
  pageNo: number;
  kind: PageKind;
  method: PageMethod;
  model: string | null;
  charCount: number;
  status: PageStatus;
  warnings: string[];
  /** Draft Markdown of the page, from the `<!-- page: N -->` markers. */
  markdown: string;
  /** Imported pages: OCR confidence 0–100 and the text before correction. */
  confidence: number | null;
  originalText: string | null;
}

export interface PipelineExtraction {
  version: PipelineVersion;
  pages: PipelinePage[];
  /** Whole draft (title heading included); null while the job has not written it. */
  markdown: string | null;
}

export interface QueueJob extends PipelineJob {
  documentTitle: string;
  fileType: KnowledgeDocumentFileType | null;
  versionNo: number | null;
}

// --- mapping ----------------------------------------------------------------------------------

function percentOf(done: number | null, total: number | null): number | null {
  if (done === null || total === null || total <= 0) return null;
  return Math.min(100, Math.round((done / total) * 100));
}

export function toPipelineJob(api: ApiJob, now: Date = new Date()): PipelineJob {
  const waitingRetry =
    api.status === "queued" && api.attempts > 0 && new Date(api.run_after).getTime() > now.getTime();
  return {
    id: api.id,
    documentId: api.document_id,
    status: api.status,
    stage: api.stage,
    attempts: api.attempts,
    maxAttempts: api.max_attempts,
    done: api.done,
    total: api.total,
    percent: api.status === "succeeded" ? 100 : percentOf(api.done, api.total),
    step: api.step,
    log: api.log.map((entry) => ({ time: formatTime(entry.at), level: entry.level, message: entry.message })),
    error: api.error,
    errorCode: api.error_code,
    createdAt: formatDateTime(api.created_at),
    startedAt: api.started_at ? formatDateTime(api.started_at) : null,
    finishedAt: api.finished_at ? formatDateTime(api.finished_at) : null,
    retryAt: waitingRetry ? formatTime(api.run_after) : null,
  };
}

export function toPipelineVersion(api: ApiVersion): PipelineVersion {
  return {
    id: api.id,
    versionNo: api.version_no,
    extractionStatus: api.extraction_status,
    reviewStatus: api.review_status,
    indexStatus: api.index_status,
    pageCount: api.page_count,
    warnings: api.warnings.map((warning) => ({
      code: warning.code,
      label: warningLabel(warning.code),
      pages: warning.pages,
    })),
    mode: api.mode,
    vlmPages: api.vlm_pages,
    provenance: toCorpusProvenance(api.provenance),
    createdBy: api.created_by?.full_name ?? null,
    createdAt: formatDateTime(api.created_at),
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/** null for versions of the web pipeline (empty provenance). */
export function toCorpusProvenance(raw: Record<string, unknown> | undefined): CorpusProvenance | null {
  if (!raw || raw.source !== "epu_corpus") return null;
  const pages = (raw.pages ?? {}) as Record<string, unknown>;
  const byMethod: Partial<Record<PageMethod, number>> = {};
  for (const [method, count] of Object.entries((pages.by_method ?? {}) as Record<string, unknown>)) {
    if (method in PAGE_METHOD_LABELS && typeof count === "number") byMethod[method as PageMethod] = count;
  }
  const extraction = raw.extraction === "ocr" || raw.extraction === "transcribed" ? raw.extraction : "text";
  const posted = textOrNull(raw.posted_on)?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return {
    extraction,
    ocrConf: typeof raw.ocr_conf === "number" ? raw.ocr_conf : null,
    structureKind: textOrNull(raw.structure_kind),
    chunkCount: numberOr(raw.chunk_count, 0),
    postedOn: posted ? `${posted[3]}/${posted[2]}/${posted[1]}` : null,
    sourceUrl: textOrNull(raw.source_url),
    originalFileUrl: textOrNull(raw.original_file_url),
    pages: {
      total: numberOr(pages.total, 0),
      byMethod,
      kept: numberOr(pages.kept, 0),
      corrected: numberOr(pages.corrected, 0),
      wordsCorrected: numberOr(pages.words_corrected, 0),
      linesDropped: numberOr(pages.lines_dropped, 0),
    },
  };
}

export function toExtractionPreview(api: ApiExtractionPreview): ExtractionPreview {
  const pagesByCategory: Partial<Record<PageCategory, number[]>> = {};
  for (const page of api.pages) {
    (pagesByCategory[page.category] ??= []).push(page.page_no);
  }
  return {
    pageCount: api.page_count,
    maxPages: api.max_pages,
    needsConfirmation: api.needs_confirmation,
    counts: api.counts,
    pagesByCategory,
    allowedModes: api.allowed_modes,
    suggestedMode: api.suggested_mode,
    suggestedVlmPages: api.suggested_vlm_pages,
  };
}

// --- page lists ("3-7, 12") -------------------------------------------------------------------

/** [3, 4, 5, 6, 7, 12] → "3–7, 12". */
/** No page can be read without Gemini: the "parser only" mode would fail on this document. */
export function needsGemini(preview: Pick<ExtractionPreview, "pagesByCategory">): boolean {
  const pages = preview.pagesByCategory;
  const readable = [pages.text, pages.text_with_images, pages.document].some((list) => list?.length);
  const onlyGemini = [pages.unreadable, pages.scan, pages.image].some((list) => list?.length);
  return onlyGemini && !readable;
}

export function formatPageRanges(pages: readonly number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let index = 0;
  while (index < sorted.length) {
    const start = sorted[index];
    let end = start;
    while (index + 1 < sorted.length && sorted[index + 1] === end + 1) {
      index += 1;
      end = sorted[index];
    }
    parts.push(start === end ? String(start) : `${start}–${end}`);
    index += 1;
  }
  return parts.join(", ");
}

/**
 * "3-7, 12" → [3, 4, 5, 6, 7, 12], or an error message in Vietnamese. Accepts "-" or "–",
 * commas, semicolons or spaces between items.
 */
export function parsePageRanges(
  input: string,
  pageCount: number
): { pages: number[] } | { error: string } {
  const pages = new Set<number>();
  // "3 - 7" is one range: drop spaces around dashes before splitting.
  const items = input.replace(/\s*[-–]\s*/g, "-").split(/[,;\s]+/).filter(Boolean);
  if (items.length === 0) return { error: "Nhập ít nhất một trang, ví dụ 3-7, 12." };
  for (const item of items) {
    const match = /^(\d+)(?:[-–](\d+))?$/.exec(item);
    if (!match) return { error: `"${item}" không phải số trang hoặc khoảng trang hợp lệ.` };
    const start = Number(match[1]);
    const end = match[2] === undefined ? start : Number(match[2]);
    if (start < 1 || end < start) return { error: `Khoảng "${item}" không hợp lệ.` };
    if (end > pageCount) return { error: `Tài liệu chỉ có ${pageCount} trang.` };
    for (let page = start; page <= end; page += 1) pages.add(page);
  }
  return { pages: [...pages].sort((a, b) => a - b) };
}

const PAGE_MARKER = /^<!--\s*page:\s*(\d+)[^>]*-->\s*$/;

/** Markdown of each page of a draft, keyed by page number (the title heading is dropped). */
export function splitMarkdownPages(markdown: string): Map<number, string> {
  const pages = new Map<number, string>();
  let current: number | null = null;
  let lines: string[] = [];
  // A page cut by several sections has several markers: its parts are joined back.
  const flush = () => {
    if (current === null) return;
    const text = lines.join("\n").trim();
    const before = pages.get(current);
    pages.set(current, before ? (text ? `${before}\n\n${text}` : before) : text);
  };
  for (const line of markdown.split(/\r?\n/)) {
    const marker = PAGE_MARKER.exec(line.trim());
    if (marker) {
      flush();
      current = Number(marker[1]);
      lines = [];
    } else if (current !== null) {
      lines.push(line);
    }
  }
  flush();
  return pages;
}

export function toPipelineExtraction(api: ApiExtraction): PipelineExtraction {
  const byPage = api.markdown ? splitMarkdownPages(api.markdown) : new Map<number, string>();
  // Documents read in one go (images, DOCX, transcribed forms) have no markers: one page.
  const whole = byPage.size === 0 && api.pages.length === 1 && api.markdown ? api.markdown.trim() : null;
  return {
    version: toPipelineVersion(api.version),
    pages: api.pages.map((page) => ({
      pageNo: page.page_no,
      kind: page.kind,
      method: page.method,
      model: page.model,
      charCount: page.char_count,
      status: page.status,
      warnings: page.warnings,
      markdown: whole ?? byPage.get(page.page_no) ?? "",
      confidence: page.confidence ?? null,
      originalText: page.original_text ?? null,
    })),
    markdown: api.markdown,
  };
}

export function toQueueJob(api: ApiQueueJob, now: Date = new Date()): QueueJob {
  return {
    ...toPipelineJob(api, now),
    documentTitle: api.document_title,
    fileType: api.file_type,
    versionNo: api.version_no,
  };
}

// --- labels -----------------------------------------------------------------------------------

/**
 * One status for lists and badges, picked from the three groups (extraction, review, index):
 * the step the document is at, or the reason it stopped.
 */
export type PipelineStageKey =
  | "uploaded"
  | "extracting"
  | "needs_vlm"
  | "extraction_failed"
  | "needs_extraction_review"
  | "extraction_approved"
  | "needs_curation_review"
  | "curation_approved"
  | "rejected"
  | "indexing"
  | "indexed"
  | "index_failed";

export function pipelineStage(state: DocumentPipelineState): PipelineStageKey {
  if (state.indexStatus !== "not_indexed") return state.indexStatus;
  if (state.extractionStatus !== "extracted") return state.extractionStatus;
  if (state.reviewStatus === "not_reviewed") return "needs_extraction_review";
  return state.reviewStatus;
}

export const PIPELINE_STAGE_TEXT: Record<PipelineStageKey, { label: string; note: string }> = {
  uploaded: { label: "Chưa trích xuất", note: "ADMIN bấm Trích xuất để bắt đầu" },
  extracting: { label: "Đang trích xuất", note: "Worker đang đọc từng trang" },
  needs_vlm: { label: "Chờ Gemini", note: "Có trang scan hoặc ảnh, Gemini đọc ở bước tiếp theo" },
  extraction_failed: { label: "Lỗi trích xuất", note: "Xem nhật ký và trích xuất lại" },
  needs_extraction_review: { label: "Chờ duyệt trích xuất", note: "ADMIN đối chiếu bản nháp với file gốc" },
  extraction_approved: { label: "Đã duyệt trích xuất", note: "Chờ sàng lọc nội dung" },
  needs_curation_review: { label: "Chờ duyệt sàng lọc", note: "ADMIN duyệt đề xuất giữ/loại" },
  curation_approved: { label: "Đã duyệt sàng lọc", note: "Sẵn sàng index" },
  rejected: { label: "Bị từ chối", note: "Bản trích xuất bị từ chối, cần trích xuất lại" },
  indexing: { label: "Đang index", note: "Đang tạo chunk và embedding" },
  indexed: { label: "Đã index", note: "Sẵn sàng phục vụ RAG" },
  index_failed: { label: "Lỗi index", note: "Xem nhật ký và index lại" },
};

export const WARNING_LABELS: Record<string, string> = {
  needs_vlm: "Chờ Gemini đọc",
  vlm_not_selected: "Không chọn Gemini nên chưa được đọc",
  unreadable_text_layer: "Lớp chữ bị lỗi mã hóa",
  images_not_read: "Có hình ảnh chưa được đọc",
  table_shape_irregular: "Bảng có ô gộp hoặc thiếu ô",
  merged_cells: "Bảng có ô gộp",
  embedded_images: "Có hình ảnh nhúng chưa được đọc",
  vlm_unclear_text: "Gemini có chỗ không đọc rõ ([?])",
  vlm_no_text: "Gemini không thấy chữ trên trang",
  vlm_failed: "Gemini không đọc được trang",
  // Pages of the imported EPU corpus (crawldataepu).
  ocr_corrected: "Đã sửa lỗi OCR",
  transcribed_from_image: "Chép lại từ ảnh",
  whole_document: "Cả tài liệu đọc một lần",
  page_dropped: "Bỏ trang khi chép lại",
  removed_when_cleaning: "Bị bỏ khi làm sạch (bìa, mục lục, đầu trang lặp)",
};

/** Codes that describe how a page was read rather than a problem to check. */
export const INFO_PAGE_CODES = new Set(["ocr_corrected", "transcribed_from_image", "whole_document"]);

export function warningLabel(code: string): string {
  return WARNING_LABELS[code] ?? code;
}

export const PAGE_KIND_LABELS: Record<PageKind, string> = {
  text: "Có chữ",
  scan: "Bản scan",
  empty: "Trang trống",
  image: "Ảnh",
  document: "Văn bản Word (cả tệp)",
};

export const PAGE_METHOD_LABELS: Record<PageMethod, string> = {
  pymupdf: "PyMuPDF",
  markitdown: "MarkItDown",
  docling: "Docling",
  gemini: "Gemini",
  tesseract: "OCR Tesseract",
  transcribed: "Chép lại từ ảnh",
  native: "Chữ có sẵn trong tệp",
  none: "—",
};

/** How crawldataepu read a whole document (catalog column cach_trich). */
export const CORPUS_EXTRACTION_LABELS: Record<CorpusProvenance["extraction"], string> = {
  text: "Lấy lớp chữ có sẵn trong tệp",
  ocr: "OCR bản scan bằng Tesseract (tiếng Việt)",
  transcribed: "Chép lại nội dung từ ảnh",
};

/** How the corpus cut a document into chunks (crawldataepu scripts/dang_tai_lieu.py). */
export const STRUCTURE_KIND_TEXT: Record<string, { label: string; rule: string }> = {
  by_article: { label: "Theo Chương / Điều", rule: "Mỗi Điều một đoạn, kèm Chương chứa nó; Điều dài được chia nhỏ nhưng giữ nhãn Điều." },
  by_heading: { label: "Theo đề mục", rule: "Cắt theo các đề mục ##, mỗi mục một đoạn." },
  by_step: {
    label: "Theo bước",
    rule: "Bỏ đầu trang lặp, bìa, mục lục, chú thích hình; mỗi chức năng một đoạn, không cắt giữa một bước.",
  },
  form: { label: "Biểu mẫu", rule: "Bỏ quốc hiệu; giữ cả mẫu trong một đoạn (tối đa 2.600 ký tự), tách phần quy định đi kèm." },
};

export const PAGE_STATUS_LABELS: Record<PageStatus, string> = {
  extracted: "Đã trích xuất",
  needs_vlm: "Chờ Gemini",
  skipped: "Bỏ qua",
  failed: "Lỗi",
};

export const EXTRACTION_MODE_TEXT: Record<ExtractionMode, { label: string; description: string }> = {
  auto: {
    label: "Tự động (kết hợp)",
    description: "Trang có chữ tốt đọc bằng PyMuPDF/Docling; trang scan, lớp chữ hỏng và ảnh gửi Gemini.",
  },
  parser_only: {
    label: "Không dùng Gemini",
    description: "Chỉ đọc chữ có sẵn trong tệp (PDF bằng PyMuPDF, DOCX bằng Docling). Trang scan hoặc lớp chữ hỏng để trống và được đánh dấu.",
  },
  by_page: {
    label: "Chọn trang cho Gemini",
    description: "Chỉ các trang bạn nhập được gửi Gemini; các trang còn lại đọc bằng PyMuPDF.",
  },
  vlm: {
    label: "Gemini VLM đọc ảnh",
    description: "Gemini đọc toàn bộ ảnh theo từng khối nội dung (tiêu đề, đoạn, danh sách, bảng). Dành riêng cho ảnh JPG/PNG.",
  },
};

export const PAGE_CATEGORY_LABELS: Record<PageCategory, string> = {
  text: "Có chữ tốt",
  text_with_images: "Có chữ, nhiều hình ảnh",
  unreadable: "Lớp chữ bị lỗi mã hóa",
  scan: "Bản scan",
  empty: "Trang trống",
  image: "Ảnh",
  document: "Văn bản DOCX",
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  queued: "Đang chờ",
  running: "Đang chạy",
  succeeded: "Hoàn tất",
  failed: "Thất bại",
  cancelled: "Đã hủy",
};

export const JOB_STAGE_LABELS: Record<JobStage, string> = {
  extract: "Trích xuất",
  vlm: "Gemini đọc trang",
  curate_suggest: "Đề xuất sàng lọc",
  index: "Index",
  reindex: "Index lại",
};

/** The kinds of job the queue page can show on their own. */
export type JobFilter = "all" | "extract" | "vlm" | "index";

export const JOB_FILTERS: readonly { value: JobFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  { value: "extract", label: "Trích xuất" },
  { value: "vlm", label: "Gemini" },
  { value: "index", label: "Index" },
];

export function jobsMatching<T extends { stage: JobStage }>(jobs: T[], filter: JobFilter): T[] {
  if (filter === "all") return jobs;
  if (filter === "index") return jobs.filter((job) => job.stage === "index" || job.stage === "reindex");
  return jobs.filter((job) => job.stage === filter);
}

// --- rules ------------------------------------------------------------------------------------

/** File types the pipeline extracts (docs/ingestion/01-audit.md §6.1). */
export const EXTRACTABLE_FILE_TYPES: readonly KnowledgeDocumentFileType[] = ["pdf", "docx", "jpg", "png"];

export function isExtractable(fileType: KnowledgeDocumentFileType | null): boolean {
  return fileType !== null && EXTRACTABLE_FILE_TYPES.includes(fileType);
}

/** Whether "Trích xuất" can be offered now (ADMIN only; the API checks again). */
export function canStartExtraction(
  fileType: KnowledgeDocumentFileType | null,
  state: DocumentPipelineState | undefined
): boolean {
  return isExtractable(fileType) && state !== undefined && state.extractionStatus !== "extracting";
}

/**
 * Pages of the version Gemini still has to read (waiting or failed), while the version is not
 * reviewed yet. Empty when there is nothing to send (the API checks again).
 */
export function pagesForGemini(extraction: PipelineExtraction | null | undefined): number[] {
  if (!extraction) return [];
  const { reviewStatus } = extraction.version;
  if (reviewStatus !== "not_reviewed" && reviewStatus !== "needs_extraction_review") return [];
  return extraction.pages
    .filter((page) => page.status === "needs_vlm" || page.status === "failed")
    .map((page) => page.pageNo);
}

export function extractActionLabel(state: DocumentPipelineState | undefined): string {
  return state && state.currentVersionId ? "Trích xuất lại" : "Trích xuất";
}

/** Strip under the title: upload → extraction → review (HITL 1) → curation (HITL 2) → index. */
export function lifecycleFromPipeline(state: DocumentPipelineState, uploadedAt: string): LifecycleStep[] {
  const extraction: LifecycleStep = (() => {
    switch (state.extractionStatus) {
      case "uploaded":
        return { label: "Trích xuất", detail: "Chưa chạy", state: "current", tone: "warning" };
      case "extracting":
        return { label: "Trích xuất", detail: "Đang chạy", state: "current", tone: "info" };
      case "needs_vlm":
        return { label: "Trích xuất", detail: "Chờ Gemini", state: "current", tone: "warning" };
      case "extraction_failed":
        return { label: "Trích xuất", detail: "Lỗi", state: "failed" };
      case "extracted":
        return {
          label: "Trích xuất",
          detail: state.pageCount ? `${state.pageCount} trang` : undefined,
          state: "done",
        };
    }
  })();
  const extracted = state.extractionStatus === "extracted";
  const review = state.reviewStatus;
  const reviewDone = ["extraction_approved", "needs_curation_review", "curation_approved"].includes(review);
  const curationDone = review === "curation_approved";
  const indexed = state.indexStatus === "indexed";
  return [
    { label: "Đã tải lên", detail: uploadedAt, state: "done" },
    extraction,
    {
      label: "Duyệt trích xuất",
      state:
        review === "rejected"
          ? "failed"
          : reviewDone
            ? "done"
            : extracted
              ? "current"
              : "upcoming",
      tone: "warning",
    },
    {
      label: "Sàng lọc",
      state: curationDone ? "done" : reviewDone ? "current" : "upcoming",
      tone: "warning",
    },
    {
      label: "Đã index",
      state:
        state.indexStatus === "index_failed"
          ? "failed"
          : indexed
            ? "current"
            : state.indexStatus === "indexing"
              ? "current"
              : "upcoming",
      tone: indexed ? "success" : "info",
    },
  ];
}
