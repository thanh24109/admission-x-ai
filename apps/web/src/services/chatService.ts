/**
 * Saved conversations, sending a question and the FAQ (/api/v1/conversations, /chat, /faqs).
 * Takes the `authFetch` of useAuth(). Errors are ApiError with the API's Vietnamese message.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError, NETWORK_ERROR_MESSAGE, readError } from "../lib/apiClient.ts";
import { cleanDocumentId, isValidUrlSyntax, parseChatResponse } from "../lib/chatClient.ts";
import type { ParsedChatSuccess } from "../lib/chatClient.ts";
import { toConversation, toConversationDetail, toFaq } from "../lib/chatConversations.ts";
import type {
  ApiConversation,
  ApiConversationDetail,
  ApiConversationPage,
  ApiFaq,
  Faq,
  FaqFormData,
} from "../lib/chatConversations.ts";
import type { AcademicConversation } from "../types/chat.ts";
import type { AuthFetch } from "./knowledgeDocumentService.ts";

const CONVERSATIONS = "/api/v1/conversations";
const FAQS = "/api/v1/faqs";

export interface SendOptions {
  /** Saves the turn in this conversation. */
  conversationId?: string;
  /** The same question again after a failure: no second copy is saved. */
  retry?: boolean;
  signal?: AbortSignal;
}

export interface ChatService {
  listConversations(cursor?: string | null): Promise<{
    items: AcademicConversation[];
    nextCursor: string | null;
  }>;
  getConversation(id: string): Promise<AcademicConversation>;
  createConversation(): Promise<AcademicConversation>;
  renameConversation(id: string, title: string): Promise<void>;
  deleteConversation(id: string): Promise<void>;
  clearMessages(id: string): Promise<void>;
  setFeedback(conversationId: string, messageId: string, feedback: "like" | "dislike" | null): Promise<void>;
  send(message: string, options?: SendOptions): Promise<ParsedChatSuccess>;
  /** Short-lived link to the original file of a cited document (at `page` for PDFs). */
  documentFileUrl(documentId: string, page?: number): Promise<string>;
  /** Published FAQ questions shown next to the chat. */
  suggestions(): Promise<string[]>;
  listFaqs(query?: string): Promise<Faq[]>;
  createFaq(data: FaqFormData): Promise<Faq>;
  updateFaq(id: string, data: Partial<FaqFormData>): Promise<Faq>;
  embedFaq(id: string): Promise<Faq>;
  deleteFaq(id: string): Promise<void>;
}

export function createChatService(authFetch: AuthFetch): ChatService {
  async function raw(path: string, init: RequestInit = {}): Promise<Response> {
    let response: Response;
    try {
      response = await authFetch(path, {
        ...init,
        headers: init.body ? { "Content-Type": "application/json", ...init.headers } : init.headers,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new ApiError(0, "network_error", NETWORK_ERROR_MESSAGE);
    }
    if (!response.ok) throw await readError(response);
    return response;
  }

  const json = async <T>(path: string, init?: RequestInit) => (await (await raw(path, init)).json()) as T;
  const faqBody = (data: Partial<FaqFormData>) =>
    JSON.stringify({
      ...(data.question !== undefined ? { question: data.question } : {}),
      ...(data.answer !== undefined ? { answer: data.answer } : {}),
      ...(data.isPublished !== undefined ? { is_published: data.isPublished } : {}),
    });

  return {
    async listConversations(cursor) {
      const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
      const page = await json<ApiConversationPage>(`${CONVERSATIONS}${query}`);
      const now = new Date();
      return { items: page.items.map((item) => toConversation(item, now)), nextCursor: page.next_cursor };
    },

    async getConversation(id) {
      return toConversationDetail(await json<ApiConversationDetail>(`${CONVERSATIONS}/${id}`));
    },

    async createConversation() {
      const created = await json<ApiConversation>(CONVERSATIONS, { method: "POST" });
      return { ...toConversation(created), loaded: true };
    },

    async renameConversation(id, title) {
      await raw(`${CONVERSATIONS}/${id}`, { method: "PATCH", body: JSON.stringify({ title }) });
    },

    async deleteConversation(id) {
      await raw(`${CONVERSATIONS}/${id}`, { method: "DELETE" });
    },

    async clearMessages(id) {
      await raw(`${CONVERSATIONS}/${id}/messages`, { method: "DELETE" });
    },

    async setFeedback(conversationId, messageId, feedback) {
      await raw(`${CONVERSATIONS}/${conversationId}/messages/${messageId}/feedback`, {
        method: "PUT",
        body: JSON.stringify({ feedback }),
      });
    },

    async send(message, options = {}) {
      const body = {
        message,
        ...(options.conversationId ? { conversation_id: options.conversationId } : {}),
        ...(options.retry ? { retry: true } : {}),
      };
      const reply = await json<unknown>("/api/v1/chat", {
        method: "POST",
        body: JSON.stringify(body),
        signal: options.signal,
      });
      return parseChatResponse(reply, message);
    },

    async documentFileUrl(documentId, page) {
      const id = cleanDocumentId(documentId);
      if (!id) throw new ApiError(400, "invalid_document", "Tài liệu không hợp lệ.");
      const query = page && Number.isInteger(page) && page > 0 ? `?page=${page}` : "";
      const link = await json<{ url?: unknown }>(`/api/v1/chat/documents/${id}/file${query}`);
      if (typeof link.url !== "string" || !isValidUrlSyntax(link.url.split("#")[0])) {
        throw new ApiError(502, "invalid_link", "Không mở được tệp gốc. Vui lòng thử lại sau.");
      }
      return link.url;
    },

    async suggestions() {
      const rows = await json<{ question: string }[]>(`${FAQS}/suggestions`);
      return rows.map((row) => row.question);
    },

    async listFaqs(query) {
      const search = query ? `?q=${encodeURIComponent(query)}` : "";
      return (await json<ApiFaq[]>(`${FAQS}${search}`)).map(toFaq);
    },

    async createFaq(data) {
      return toFaq(await json<ApiFaq>(FAQS, { method: "POST", body: faqBody(data) }));
    },

    async updateFaq(id, data) {
      return toFaq(await json<ApiFaq>(`${FAQS}/${id}`, { method: "PATCH", body: faqBody(data) }));
    },

    async embedFaq(id) {
      return toFaq(await json<ApiFaq>(`${FAQS}/${id}/embed`, { method: "POST" }));
    },

    async deleteFaq(id) {
      await raw(`${FAQS}/${id}`, { method: "DELETE" });
    },
  };
}
