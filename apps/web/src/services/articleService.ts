/**
 * AI summary for the article editor (POST /api/v1/articles/summary, Gemini on the server).
 * Takes the `authFetch` of useAuth(); failures throw ApiError with the backend's message.
 */

import { ApiError, readError } from "../lib/apiClient.ts";

export type AuthFetch = (path: string, init?: RequestInit) => Promise<Response>;

export async function summarizeArticle(
  authFetch: AuthFetch,
  article: { title: string; content: string },
  signal?: AbortSignal,
): Promise<string> {
  let response: Response;
  try {
    response = await authFetch("/api/v1/articles/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: article.title.trim(), content: article.content.trim() }),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "network_error", "Không kết nối được tới máy chủ. Vui lòng thử lại.");
  }
  if (!response.ok) throw await readError(response);
  return ((await response.json()) as { summary: string }).summary;
}
