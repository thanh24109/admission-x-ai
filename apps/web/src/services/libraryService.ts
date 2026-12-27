/**
 * Student document library API client (/api/v1/library; originals through the chat file link).
 *
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's message.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { toLibraryDetail, toLibraryDocument } from "../lib/library.ts";
import type {
  ApiLibraryDetail,
  ApiLibraryDocument,
  LibraryDetail,
  LibraryDocument,
} from "../lib/library.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

const LIBRARY = "/api/v1/library/documents";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isLibraryDocumentId(id: string): boolean {
  return UUID.test(id);
}

export interface LibraryService {
  list(): Promise<LibraryDocument[]>;
  get(id: string): Promise<LibraryDetail>;
  /** Short-lived signed link to the original file (at `page` for PDFs). */
  fileUrl(id: string, page?: number | null): Promise<string>;
}

export function createLibraryService(authFetch: AuthFetch): LibraryService {
  async function json<T>(path: string): Promise<T> {
    let response: Response;
    try {
      response = await authFetch(path);
    } catch {
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    return (await response.json()) as T;
  }

  const checkId = (id: string) => {
    if (!isLibraryDocumentId(id)) {
      throw new ApiError(404, "document_not_found", "Không tìm thấy tài liệu.");
    }
  };

  return {
    async list() {
      return (await json<ApiLibraryDocument[]>(LIBRARY)).map(toLibraryDocument);
    },

    async get(id) {
      checkId(id);
      return toLibraryDetail(await json<ApiLibraryDetail>(`${LIBRARY}/${id}`));
    },

    async fileUrl(id, page) {
      checkId(id);
      const query = page && Number.isInteger(page) && page > 0 ? `?page=${page}` : "";
      const link = await json<{ url?: unknown }>(`/api/v1/chat/documents/${id}/file${query}`);
      if (typeof link.url !== "string" || !/^https?:\/\//i.test(link.url)) {
        throw new ApiError(502, "invalid_link", "Không mở được tệp gốc. Vui lòng thử lại sau.");
      }
      return link.url;
    },
  };
}
