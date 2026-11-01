/**
 * Knowledge document API client (/api/v1/knowledge-documents) for /admin/documents.
 *
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's Vietnamese
 * message (e.g. duplicate_file, file_content_mismatch).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import {
  buildListQuery,
  toKnowledgeDocument,
  toStatsData,
  toUpdatePayload,
  toUploadForm,
} from "../lib/knowledgeDocuments.ts";
import type {
  ApiKnowledgeDocument,
  ApiKnowledgeDocumentPage,
  ApiKnowledgeDocumentStats,
  DocumentEditData,
  KnowledgeDocumentPage,
  UploadInput,
} from "../lib/knowledgeDocuments.ts";
import type {
  KnowledgeDocument,
  KnowledgeFilterState,
  KnowledgeStatsData,
} from "../types/knowledgeDocument.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const BASE = "/api/v1/knowledge-documents";

export interface KnowledgeDocumentService {
  list(filters: KnowledgeFilterState, page: number, pageSize: number): Promise<KnowledgeDocumentPage>;
  stats(): Promise<KnowledgeStatsData>;
  get(id: string): Promise<KnowledgeDocument>;
  /** Multipart upload; the server checks type, content, size and duplicates. */
  upload(input: UploadInput): Promise<KnowledgeDocument>;
  /** Sends only changed fields; resolves with `original` when nothing changed. */
  update(original: KnowledgeDocument, data: DocumentEditData): Promise<KnowledgeDocument>;
  /** Resolves with the number of documents moved. */
  bulkChangeCategory(ids: string[], categoryId: string): Promise<number>;
  reprocess(id: string): Promise<KnowledgeDocument>;
  /** Short-lived signed URL; `inline` for viewing, otherwise it downloads under the original name. */
  fileUrl(id: string, inline?: boolean): Promise<{ url: string; fileName: string }>;
  remove(id: string): Promise<void>;
  /** Resolves with the number of documents deleted. */
  bulkRemove(ids: string[]): Promise<number>;
}

export function createKnowledgeDocumentService(authFetch: AuthFetch): KnowledgeDocumentService {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      // JSON bodies get a Content-Type; FormData sets its own multipart boundary.
      const isJson = typeof init.body === "string";
      response = await authFetch(path, {
        ...init,
        headers: isJson ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  return {
    async list(filters, page, pageSize) {
      const query = buildListQuery(filters, page, pageSize);
      const body = await request<ApiKnowledgeDocumentPage>(`${BASE}?${query}`);
      return { items: body.items.map(toKnowledgeDocument), total: body.total };
    },

    async stats() {
      return toStatsData(await request<ApiKnowledgeDocumentStats>(`${BASE}/stats`));
    },

    async get(id) {
      return toKnowledgeDocument(await request<ApiKnowledgeDocument>(`${BASE}/${id}`));
    },

    async upload(input) {
      const created = await request<ApiKnowledgeDocument>(BASE, {
        method: "POST",
        body: toUploadForm(input),
      });
      return toKnowledgeDocument(created);
    },

    async update(original, data) {
      const changes = toUpdatePayload(original, data);
      if (Object.keys(changes).length === 0) return original;
      const updated = await request<ApiKnowledgeDocument>(`${BASE}/${original.id}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      return toKnowledgeDocument(updated);
    },

    async bulkChangeCategory(ids, categoryId) {
      const result = await request<{ affected: number }>(`${BASE}/bulk/category`, {
        method: "POST",
        body: JSON.stringify({ ids, category_id: categoryId }),
      });
      return result.affected;
    },

    async reprocess(id) {
      // Queues a new extraction (ADMIN only); the response also carries the version and job.
      const accepted = await request<{ document: ApiKnowledgeDocument }>(
        `${BASE}/${id}/reprocess`,
        { method: "POST" }
      );
      return toKnowledgeDocument(accepted.document);
    },

    async fileUrl(id, inline = false) {
      const query = inline ? "?inline=true" : "";
      const link = await request<{ url: string; expires_in: number; file_name: string }>(
        `${BASE}/${id}/download${query}`
      );
      return { url: link.url, fileName: link.file_name };
    },

    async remove(id) {
      await request<void>(`${BASE}/${id}`, { method: "DELETE" });
    },

    async bulkRemove(ids) {
      const result = await request<{ affected: number }>(`${BASE}/bulk/delete`, {
        method: "POST",
        body: JSON.stringify({ ids }),
      });
      return result.affected;
    },
  };
}
