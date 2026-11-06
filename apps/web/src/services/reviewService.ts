/**
 * ADMIN review API client (HITL 1 and HITL 2): /api/v1/knowledge-documents/{id}/review,
 * /sections and /curation. Every change names the version it was made on; a newer extraction
 * gives ApiError `version_changed`.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { toChunkView, toDocumentReview } from "../lib/review.ts";
import type {
  ApiChunk,
  ApiReview,
  ChunkSearchResult,
  DocumentChunkView,
  DocumentReview,
  SectionDecision,
} from "../lib/review.ts";
import type { AuthFetch } from "./knowledgeDocumentService.ts";

const BASE = "/api/v1/knowledge-documents";

export interface ReviewService {
  get(id: string): Promise<DocumentReview>;
  /** Save the edited Markdown (not approved). */
  save(id: string, versionId: string, markdown: string): Promise<DocumentReview>;
  /** Approve the extraction (saving `markdown` first when given): sections for HITL 2. */
  approve(id: string, versionId: string, markdown?: string): Promise<DocumentReview>;
  reject(id: string, versionId: string, note: string): Promise<DocumentReview>;
  decide(id: string, versionId: string, decisions: Record<string, SectionDecision>): Promise<DocumentReview>;
  /** Approve the curation: curated Markdown, then the index job. */
  approveCuration(id: string, versionId: string): Promise<DocumentReview>;
  /** Back from HITL 2 to HITL 1. */
  reopen(id: string, versionId: string): Promise<DocumentReview>;
  /** Approved document back to a review, to index it again; it leaves the chat until then. */
  reopenApproved(id: string, versionId: string, target: "extraction" | "curation"): Promise<DocumentReview>;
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
    approve: (id, versionId, markdown) =>
      send(`${id}/review/approve`, "POST", markdown === undefined ? { version_id: versionId } : { version_id: versionId, markdown }),
    reject: (id, versionId, note) => send(`${id}/review/reject`, "POST", { version_id: versionId, note }),
    decide: (id, versionId, decisions) =>
      send(`${id}/sections`, "PUT", {
        version_id: versionId,
        decisions: Object.entries(decisions).map(([sectionId, decision]) => ({ id: sectionId, decision })),
      }),
    approveCuration: (id, versionId) => send(`${id}/curation/approve`, "POST", { version_id: versionId }),
    reopen: (id, versionId) => send(`${id}/curation/reopen`, "POST", { version_id: versionId }),
    reopenApproved: (id, versionId, target) => send(`${id}/review/reopen`, "POST", { version_id: versionId, target }),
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
