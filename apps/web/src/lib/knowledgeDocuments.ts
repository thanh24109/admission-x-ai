/**
 * Mapping between the knowledge document API (/api/v1/knowledge-documents) and /admin/documents.
 *
 * API contract: apps/api/app/schemas/knowledge_documents.py, docs/knowledge-sources/01-audit.md.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { formatDateTime } from "./adminUsers.ts";
import type {
  KnowledgeDocument,
  KnowledgeDocumentFileType,
  KnowledgeDocumentStatus,
  KnowledgeFilterState,
  KnowledgeStatsData,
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
  uploaded_by: { id: string; full_name: string } | null;
  created_at: string;
  updated_at: string;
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
}

export interface KnowledgeDocumentPage {
  items: KnowledgeDocument[];
  total: number;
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
  };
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
  return params;
}

export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
