/**
 * Mapping between the knowledge document API (/api/v1/knowledge-documents) and /admin/documents.
 *
 * API contract: apps/api/app/schemas/knowledge_documents.py, docs/knowledge-sources/01-audit.md.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { formatDateTime } from "./adminUsers.ts";
import type {
  DocumentValidityValue,
  ExtractionStatus,
  IndexStatus,
  KnowledgeDocument,
  KnowledgeDocumentMeta,
  KnowledgeDocumentFileType,
  KnowledgeDocumentStatus,
  KnowledgeFilterState,
  KnowledgeStatsData,
  ReviewStatus,
} from "../types/knowledgeDocument.ts";

export interface ApiKnowledgeDocument {
  id: string;
  title: string;
  description: string;
  keywords: string[];
  category: { id: string; name: string };
  file_name: string | null;
  file_type: KnowledgeDocumentFileType | null;
  mime_type: string | null;
  size_bytes: number | null;
  processing_status: KnowledgeDocumentStatus;
  processing_error: string | null;
  extraction_status: ExtractionStatus;
  review_status: ReviewStatus;
  index_status: IndexStatus;
  page_count: number | null;
  current_version_id: string | null;
  uploaded_by: { id: string; full_name: string } | null;
  created_at: string;
  updated_at: string;
  // Legal metadata (Alembic 0017) and chunks of the current version.
  origin?: string;
  doc_code?: string | null;
  doc_type?: string | null;
  issuing_number?: string | null;
  issued_on?: string | null;
  posted_on?: string | null;
  structure_kind?: string | null;
  validity?: string;
  validity_note?: string | null;
  source_url?: string | null;
  cohort_from?: number | null;
  cohort_to?: number | null;
  chunk_count?: number;
}

export interface ApiKnowledgeDocumentPage {
  items: ApiKnowledgeDocument[];
  total: number;
  page: number;
  page_size: number;
}

export interface ApiKnowledgeDocumentStats {
  total: number;
  indexed: number;
  processing: number;
  pending: number;
  failed: number;
  added_last_7_days: number;
  serving?: number;
  by_validity?: Record<string, number>;
  by_file_type?: Record<string, number>;
  by_origin?: Record<string, number>;
}

export interface KnowledgeDocumentPage {
  items: KnowledgeDocument[];
  total: number;
}

const API_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Documents of the API have uuid ids; other ids (e.g. "kdoc-14") are mock documents. */
export function isApiDocumentId(id: string): boolean {
  return API_ID_RE.test(id);
}

export function toKnowledgeDocument(api: ApiKnowledgeDocument): KnowledgeDocument {
  return {
    id: api.id,
    title: api.title,
    filename: api.file_name ?? "",
    description: api.description,
    categoryId: api.category.id,
    categoryName: api.category.name,
    fileType: api.file_type,
    fileSizeBytes: api.size_bytes ?? 0,
    status: api.processing_status,
    uploadedAt: formatDateTime(api.created_at),
    errorMessage: api.processing_error ?? undefined,
    keywords: api.keywords,
    uploadedBy: api.uploaded_by?.full_name,
    pipeline: {
      extractionStatus: api.extraction_status,
      reviewStatus: api.review_status,
      indexStatus: api.index_status,
      pageCount: api.page_count,
      currentVersionId: api.current_version_id,
    },
    meta: toDocumentMeta(api),
  };
}

const VALIDITIES = new Set<DocumentValidityValue>(["in_force", "transitional", "to_verify", "superseded"]);
const DOC_TYPES = new Set(["regulation", "guide", "form"]);

/** "2024-10-22" → "22/10/2024". */
function isoToVietnamese(iso?: string | null): string | undefined {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : undefined;
}

export function toDocumentMeta(api: ApiKnowledgeDocument): KnowledgeDocumentMeta {
  const validity = VALIDITIES.has(api.validity as DocumentValidityValue)
    ? (api.validity as DocumentValidityValue)
    : "in_force";
  return {
    origin: api.origin === "epu_corpus" ? "epu_corpus" : "upload",
    docCode: api.doc_code ?? undefined,
    docType: api.doc_type && DOC_TYPES.has(api.doc_type) ? (api.doc_type as KnowledgeDocumentMeta["docType"]) : undefined,
    issuingNumber: api.issuing_number ?? undefined,
    issuedOn: isoToVietnamese(api.issued_on),
    postedOn: isoToVietnamese(api.posted_on),
    structureKind: api.structure_kind ?? undefined,
    validity,
    validityNote: api.validity_note ?? undefined,
    sourceUrl: api.source_url ?? undefined,
    cohortFrom: api.cohort_from ?? undefined,
    cohortTo: api.cohort_to ?? undefined,
    chunkCount: api.chunk_count ?? 0,
  };
}

/** Imported EPU documents change only by importing again (409 imported_document_locked). */
export function isImported(doc: { meta?: KnowledgeDocumentMeta }): boolean {
  return doc.meta?.origin === "epu_corpus";
}

/** "95,2%": share of indexed documents, one decimal, Vietnamese decimal comma. */
export function formatPercent(part: number, total: number): string {
  if (total <= 0) return "0%";
  const value = (part / total) * 100;
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `${text.replace(".", ",")}%`;
}

export function toStatsData(api: ApiKnowledgeDocumentStats): KnowledgeStatsData {
  return {
    total: api.total,
    addedLast7Days: api.added_last_7_days,
    indexed: api.indexed,
    indexedPercent: formatPercent(api.indexed, api.total),
    // "Chờ xử lý" covers both waiting and running documents.
    pending: api.pending + api.processing,
    processing: api.processing,
    failed: api.failed,
    // Only when the API sends them (older APIs and tests do not).
    ...(api.by_file_type && {
      formats: Object.entries(api.by_file_type)
        .sort((a, b) => b[1] - a[1])
        .map(([type, count]) => ({ label: type.toUpperCase(), count })),
    }),
    ...(api.serving !== undefined && { serving: api.serving }),
    ...(api.by_validity && {
      byValidity: Object.fromEntries(
        Object.entries(api.by_validity).filter(([key]) => VALIDITIES.has(key as DocumentValidityValue))
      ) as KnowledgeStatsData["byValidity"],
    }),
  };
}

export const EMPTY_STATS: KnowledgeStatsData = {
  total: 0,
  addedLast7Days: 0,
  indexed: 0,
  indexedPercent: "0%",
  pending: 0,
  processing: 0,
  failed: 0,
};

/** Query string of GET /knowledge-documents for the filters of the page. */
export function buildListQuery(
  filters: KnowledgeFilterState,
  page: number,
  pageSize: number
): URLSearchParams {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  const q = filters.search.trim();
  if (q) params.set("q", q);
  if (filters.category !== "all") params.set("category_id", filters.category);
  if (filters.fileType !== "all") params.set("file_type", filters.fileType);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.sortBy !== "newest") params.set("sort", filters.sortBy);
  if (filters.origin && filters.origin !== "all") params.set("origin", filters.origin);
  if (filters.documentValidity && filters.documentValidity !== "all") {
    params.set("validity", filters.documentValidity);
  }
  return params;
}

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

// --- writes -----------------------------------------------------------------------------------

/** Longest title the API accepts. */
export const TITLE_MAX_LENGTH = 255;

export interface DocumentEditData {
  title: string;
  description: string;
  categoryId: string;
  keywords: string[];
}

/** Trim, collapse spaces and drop case-insensitive duplicates, like the API does. */
export function normalizeKeywords(keywords: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of keywords) {
    const keyword = raw.trim().split(/\s+/).filter(Boolean).join(" ");
    if (keyword && !seen.has(keyword.toLowerCase())) {
      seen.add(keyword.toLowerCase());
      result.push(keyword);
    }
  }
  return result;
}

/** Body of PATCH /knowledge-documents/{id}: only the fields that differ from `original`. */
export function toUpdatePayload(
  original: KnowledgeDocument,
  data: DocumentEditData
): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  const title = data.title.trim().split(/\s+/).filter(Boolean).join(" ");
  if (title !== original.title) changes.title = title;
  const description = data.description.trim();
  if (description !== original.description) changes.description = description;
  if (data.categoryId !== original.categoryId) changes.category_id = data.categoryId;
  const keywords = normalizeKeywords(data.keywords);
  if (keywords.join("\u0000") !== (original.keywords ?? []).join("\u0000")) {
    changes.keywords = keywords;
  }
  return changes;
}

export interface UploadInput {
  file: Blob;
  fileName: string;
  title: string;
  categoryId: string;
  description?: string;
  keywords?: string[];
}

export function toUploadForm(input: UploadInput): FormData {
  const form = new FormData();
  form.append("file", input.file, input.fileName);
  form.append("title", input.title.trim());
  form.append("category_id", input.categoryId);
  if (input.description?.trim()) form.append("description", input.description.trim());
  const keywords = normalizeKeywords(input.keywords ?? []);
  if (keywords.length > 0) form.append("keywords", keywords.join(","));
  return form;
}
