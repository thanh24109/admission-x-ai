/**
 * Document category API client (/api/v1/document-categories).
 *
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's Vietnamese
 * message (e.g. name_taken, category_in_use with `documentCount`).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import {
  toCreatePayload,
  toDocumentCategory,
  toUpdatePayload,
} from "../lib/documentCategories.ts";
import type { ApiDocumentCategory } from "../lib/documentCategories.ts";
import type { CategoryFormData, DocumentCategory } from "../types/documentCategory.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const BASE = "/api/v1/document-categories";

export interface DocumentCategoryService {
  /** Sorted by name; `query` is matched on the server ignoring accents. */
  list(query?: string): Promise<DocumentCategory[]>;
  get(id: string): Promise<DocumentCategory>;
  /** Slug the server would assign to `name` (excluding category `excludeId`). */
  previewSlug(name: string, excludeId?: string): Promise<string>;
  create(data: CategoryFormData): Promise<DocumentCategory>;
  /** Sends only changed fields; resolves with `original` when nothing changed. */
  update(original: DocumentCategory, data: CategoryFormData): Promise<DocumentCategory>;
  /** With documents, `moveTo` is required: they are moved there, then the category is deleted. */
  remove(id: string, moveTo?: string): Promise<void>;
}

export function createDocumentCategoryService(authFetch: AuthFetch): DocumentCategoryService {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    let response: Response;
    try {
      response = await authFetch(path, {
        ...init,
        headers: init.body ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  return {
    async list(query) {
      const q = query?.trim();
      const path = q ? `${BASE}?${new URLSearchParams({ q })}` : BASE;
      return (await request<ApiDocumentCategory[]>(path)).map(toDocumentCategory);
    },

    async get(id) {
      return toDocumentCategory(await request<ApiDocumentCategory>(`${BASE}/${id}`));
    },

    async previewSlug(name, excludeId) {
      const params = new URLSearchParams({ name });
      if (excludeId) params.set("exclude", excludeId);
      return (await request<{ slug: string }>(`${BASE}/slug-preview?${params}`)).slug;
    },

    async create(data) {
      const created = await request<ApiDocumentCategory>(BASE, {
        method: "POST",
        body: JSON.stringify(toCreatePayload(data)),
      });
      return toDocumentCategory(created);
    },

    async update(original, data) {
      const changes = toUpdatePayload(data, original);
      if (Object.keys(changes).length === 0) return original;
      const updated = await request<ApiDocumentCategory>(`${BASE}/${original.id}`, {
        method: "PATCH",
        body: JSON.stringify(changes),
      });
      return toDocumentCategory(updated);
    },

    async remove(id, moveTo) {
      const query = moveTo ? `?${new URLSearchParams({ move_to: moveTo })}` : "";
      await request<void>(`${BASE}/${id}${query}`, { method: "DELETE" });
    },
  };
}
