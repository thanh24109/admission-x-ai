/**
 * Document pipeline API client: extraction requests, Gemini runs, jobs, versions, the draft and
 * the queue (/api/v1/knowledge-documents/{id}/extract|vlm|jobs|versions|extraction and /jobs).
 *
 * Takes the `authFetch` of useAuth(). A document longer than the page limit is refused with
 * ApiError code `confirmation_required` (`details.page_count`, `details.max_pages`).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { toKnowledgeDocument } from "../lib/knowledgeDocuments.ts";
import type { ApiKnowledgeDocument } from "../lib/knowledgeDocuments.ts";
import {
  toExtractionPreview,
  toPipelineExtraction,
  toPipelineJob,
  toPipelineVersion,
  toQueueJob,
} from "../lib/ingestion.ts";
import type {
  ApiExtraction,
  ApiExtractionPreview,
  ApiJob,
  ApiProcessingQueue,
  ApiVersion,
  ExtractionMode,
  ExtractionPreview,
  PipelineExtraction,
  PipelineJob,
  PipelineVersion,
  QueueJob,
} from "../lib/ingestion.ts";
import type { KnowledgeDocument } from "../types/knowledgeDocument.ts";
import type { AuthFetch } from "./knowledgeDocumentService.ts";

const BASE = "/api/v1/knowledge-documents";

export interface ExtractionStarted {
  document: KnowledgeDocument;
  job: PipelineJob;
  version: PipelineVersion;
}

export interface ExtractionChoice {
  mode: ExtractionMode;
  /** Pages Gemini reads, for mode "by_page". */
  vlmPages?: number[];
  /** Needed for documents longer than the page limit. */
  confirmLarge?: boolean;
}

export interface IngestionService {
  /** Pre-check of the pages and suggested mode (ADMIN); extracts nothing. */
  preview(id: string): Promise<ExtractionPreview>;
  /** Queue an extraction in the chosen mode, as a new version (ADMIN). */
  extract(id: string, choice: ExtractionChoice): Promise<ExtractionStarted>;
  /** Let Gemini read the pages of the current version still waiting or failed (ADMIN). */
  sendToGemini(id: string): Promise<{ document: KnowledgeDocument; job: PipelineJob }>;
  jobs(id: string): Promise<PipelineJob[]>;
  versions(id: string): Promise<PipelineVersion[]>;
  /** Current version by default; null when the document was never extracted. */
  extraction(id: string, versionNo?: number): Promise<PipelineExtraction | null>;
  queue(recent?: number): Promise<{ active: QueueJob[]; recent: QueueJob[] }>;
}

/** Page count and limit of a `confirmation_required` refusal, null for other errors. */
export function confirmationNeeded(error: unknown): { pageCount: number; maxPages: number } | null {
  if (!(error instanceof ApiError) || error.code !== "confirmation_required") return null;
  const pageCount = Number(error.details.page_count);
  const maxPages = Number(error.details.max_pages);
  return Number.isFinite(pageCount) && Number.isFinite(maxPages) ? { pageCount, maxPages } : null;
}

export function createIngestionService(authFetch: AuthFetch): IngestionService {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      const isJson = typeof init.body === "string";
      response = await authFetch(path, {
        ...init,
        headers: isJson ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    return (await response.json()) as T;
  }

  return {
    async preview(id) {
      return toExtractionPreview(await request<ApiExtractionPreview>(`${BASE}/${id}/extraction-preview`));
    },

    async extract(id, choice) {
      const payload = {
        mode: choice.mode,
        vlm_pages: choice.mode === "by_page" ? choice.vlmPages ?? [] : [],
        confirm_large: choice.confirmLarge ?? false,
      };
      const body = await request<{ document: ApiKnowledgeDocument; job: ApiJob; version: ApiVersion }>(
        `${BASE}/${id}/extract`,
        { method: "POST", body: JSON.stringify(payload) }
      );
      return {
        document: toKnowledgeDocument(body.document),
        job: toPipelineJob(body.job),
        version: toPipelineVersion(body.version),
      };
    },

    async sendToGemini(id) {
      const body = await request<{ document: ApiKnowledgeDocument; job: ApiJob }>(`${BASE}/${id}/vlm`, {
        method: "POST",
      });
      return { document: toKnowledgeDocument(body.document), job: toPipelineJob(body.job) };
    },

    async jobs(id) {
      return (await request<ApiJob[]>(`${BASE}/${id}/jobs`)).map((job) => toPipelineJob(job));
    },

    async versions(id) {
      return (await request<ApiVersion[]>(`${BASE}/${id}/versions`)).map(toPipelineVersion);
    },

    async extraction(id, versionNo) {
      const query = versionNo ? `?version_no=${versionNo}` : "";
      try {
        return toPipelineExtraction(await request<ApiExtraction>(`${BASE}/${id}/extraction${query}`));
      } catch (error) {
        if (error instanceof ApiError && error.code === "no_extraction") return null;
        throw error;
      }
    },

    async queue(recent = 20) {
      const body = await request<ApiProcessingQueue>(`${BASE}/jobs?recent=${recent}`);
      const now = new Date();
      return {
        active: body.active.map((job) => toQueueJob(job, now)),
        recent: body.recent.map((job) => toQueueJob(job, now)),
      };
    },
  };
}
