/**
 * Saved conversations and the FAQ: API shapes of /api/v1/conversations and /api/v1/faqs and their
 * UI mapping (docs/chat/01-chat-and-faq.md).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { formatDate, formatTime } from "./adminUsers.ts";
import { formatSafeCitation, parseAnswerDetails } from "./chatClient.ts";
import type { AcademicConversation, ChatCitation, ChatMessage } from "../types/chat.ts";

export const DEFAULT_CONVERSATION_TITLE = "Hội thoại mới";

export interface ApiConversation {
  id: string;
  title: string;
  message_count: number;
  created_at: string;
  last_message_at: string;
}

export interface ApiConversationPage {
  items: ApiConversation[];
  next_cursor: string | null;
}

export interface ApiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: unknown[];
  source: string | null;
  handover: boolean;
  feedback: "like" | "dislike" | null;
  created_at: string;
  /** R3 answers: status, points, documents, notices (absent or empty on older messages). */
  status?: string | null;
  points?: unknown[];
  documents?: unknown[];
  notices?: unknown[];
}

export interface ApiConversationDetail extends ApiConversation {
  messages: ApiMessage[];
}

export interface ApiFaq {
  id: string;
  question: string;
  answer: string;
  is_published: boolean;
  use_count: number;
  category: string | null;
  keywords: string[];
  source_url: string | null;
  has_embedding: boolean;
  created_at: string;
  updated_at: string;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  isPublished: boolean;
  useCount: number;
  category: string | null;
  sourceUrl: string | null;
  /** False: only the exact wording matches, similar questions go to RAG. */
  hasEmbedding: boolean;
  updatedAt: string;
}

export interface FaqFormData {
  question: string;
  answer: string;
  isPublished: boolean;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Vừa xong", "18 phút trước", "2 giờ trước", "3 ngày trước", then the date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const elapsed = now.getTime() - new Date(iso).getTime();
  if (elapsed < MINUTE) return "Vừa xong";
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)} phút trước`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)} giờ trước`;
  if (elapsed < 7 * DAY) return `${Math.floor(elapsed / DAY)} ngày trước`;
  return formatDate(iso);
}

export function toConversation(api: ApiConversation, now: Date = new Date()): AcademicConversation {
  return {
    id: api.id,
    title: api.title,
    messageCount: api.message_count,
    updatedAt: relativeTime(api.last_message_at, now),
    messages: [],
    loaded: false,
  };
}

function toCitations(raw: unknown[]): ChatCitation[] {
  return raw
    .map((citation, index) => formatSafeCitation(citation, index))
    .filter((citation): citation is ChatCitation => citation !== null);
}

export function toMessage(api: ApiMessage): ChatMessage {
  const citations = toCitations(api.citations ?? []);
  const details = parseAnswerDetails(api as unknown as Record<string, unknown>);
  return {
    status: details.status,
    points: details.points.length ? details.points : undefined,
    documents: details.documents.length ? details.documents : undefined,
    notices: details.notices.length ? details.notices : undefined,
    ticketDraft: details.ticketDraft,
    id: api.id,
    role: api.role,
    content: api.content,
    timestamp: formatTime(api.created_at),
    citations: citations.length > 0 ? citations : undefined,
    feedback: api.feedback,
    source: api.source,
    handover: api.handover,
  };
}

export function toConversationDetail(
  api: ApiConversationDetail,
  now: Date = new Date()
): AcademicConversation {
  return { ...toConversation(api, now), messages: api.messages.map(toMessage), loaded: true };
}

export function toFaq(api: ApiFaq): Faq {
  return {
    id: api.id,
    question: api.question,
    answer: api.answer,
    isPublished: api.is_published,
    useCount: api.use_count,
    category: api.category,
    sourceUrl: api.source_url,
    hasEmbedding: api.has_embedding,
    updatedAt: formatDate(api.updated_at),
  };
}

/** Whether a message exists on the server (feedback can only be saved for those). */
export function isSavedMessage(id: string): boolean {
  return !id.startsWith("msg-");
}

/** The next group of suggested questions, wrapping around. */
export function suggestionPage(questions: string[], page: number, size = 6): string[] {
  if (questions.length <= size) return questions;
  const pages = Math.ceil(questions.length / size);
  const start = (page % pages) * size;
  return questions.slice(start, start + size);
}
