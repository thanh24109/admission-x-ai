/**
 * ADMIN review API client (one screen): /api/v1/knowledge-documents/{id}/review, /preview,
 * /publish, /reject, /reopen. Every change names the version it was made on; a newer extraction
 * gives ApiError `version_changed`.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { toApiInfo, toChunkView, toDocumentReview, toReviewPreview } from "../lib/review.ts";
import type {
  ApiChunk,
  ApiReview,
  ApiReviewPreview,
  ChunkSearchResult,
  DocumentChunkView,
  DocumentInfoForm,
  DocumentReview,
  ReviewPreview,
} from "../lib/review.ts";
import type { AuthFetch } from "./knowledgeDocumentService.ts";

const BASE = "/api/v1/knowledge-documents";

export interface ReviewService {
  get(id: string): Promise<DocumentReview>;
  /** Save the edited text without publishing. */
  save(id: string, versionId: string, markdown: string): Promise<DocumentReview>;
  /** The chunks the text gives (nothing saved), with what the first page suggests. */
  preview(id: string, versionId: string, markdown: string, info: DocumentInfoForm): Promise<ReviewPreview>;
  /** "Đưa vào kho": text, chunks (minus `excluded` positions) and info, then the index job. */
  publish(
    id: string,
    versionId: string,
    markdown: string,
    excluded: number[],
    info: DocumentInfoForm
  ): Promise<DocumentReview>;
  reject(id: string, versionId: string, note: string): Promise<DocumentReview>;
  /** A published document back to the review, to index it again; it leaves the chat until then. */
  reopenApproved(id: string, versionId: string): Promise<DocumentReview>;
  /** Indexed chunks of the document, in order. */
  chunks(id: string): Promise<DocumentChunkView[]>;
  /** Try a question against the document's chunks (same embedding model as the chat). */
  searchChunks(id: string, query: string): Promise<ChunkSearchResult>;
}

export function createReviewService(authFetch: AuthFetch): ReviewService {
  async function raw<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await authFetch(`${BASE}/${path}`, {
        ...init,
        headers: init.body ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    return (await response.json()) as T;
  }

  const request = async (path: string, init: RequestInit = {}) => toDocumentReview(await raw<ApiReview>(path, init));

  const send = (path: string, method: "POST" | "PUT", body: unknown) =>
    request(path, { method, body: JSON.stringify(body) });

  return {
    get: (id) => request(`${id}/review`),
    save: (id, versionId, markdown) => send(`${id}/review`, "PUT", { version_id: versionId, markdown }),
    preview: async (id, versionId, markdown, info) =>
      toReviewPreview(
        await raw<ApiReviewPreview>(`${id}/review/preview`, {
          method: "POST",
          body: JSON.stringify({ version_id: versionId, markdown, info: toApiInfo(info) }),
        })
      ),
    publish: (id, versionId, markdown, excluded, info) =>
      send(`${id}/review/publish`, "POST", { version_id: versionId, markdown, excluded, info: toApiInfo(info) }),
    reject: (id, versionId, note) => send(`${id}/review/reject`, "POST", { version_id: versionId, note }),
    reopenApproved: (id, versionId) => send(`${id}/review/reopen`, "POST", { version_id: versionId }),
    chunks: async (id) => (await raw<ApiChunk[]>(`${id}/chunks`)).map(toChunkView),
    searchChunks: async (id, query) => {
      const body = await raw<{ query: string; min_similarity: number; results: ApiChunk[] }>(`${id}/chunks/search`, {
        method: "POST",
        body: JSON.stringify({ query }),
      });
      return { query: body.query, minSimilarity: body.min_similarity, results: body.results.map(toChunkView) };
    },
  };
}
