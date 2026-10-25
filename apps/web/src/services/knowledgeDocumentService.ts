/**
 * Knowledge document API client (/api/v1/knowledge-documents) for /admin/documents.
 *
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's Vietnamese
 * message (e.g. duplicate_file, file_content_mismatch).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { buildListQuery, toKnowledgeDocument, toStatsData } from "../lib/knowledgeDocuments.ts";
import type {
  ApiKnowledgeDocumentPage,
  ApiKnowledgeDocumentStats,
  KnowledgeDocumentPage,
} from "../lib/knowledgeDocuments.ts";
import type { KnowledgeFilterState, KnowledgeStatsData } from "../types/knowledgeDocument.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const BASE = "/api/v1/knowledge-documents";

export interface KnowledgeDocumentService {
  list(filters: KnowledgeFilterState, page: number, pageSize: number): Promise<KnowledgeDocumentPage>;
  stats(): Promise<KnowledgeStatsData>;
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
  };
}
