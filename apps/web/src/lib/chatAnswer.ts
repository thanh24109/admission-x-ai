/**
 * Display helpers of R3 answers (docs/rag-epu/PLAN.md): citation pills, validity and document
 * labels, dates, the cohort follow-up and the support-ticket link of an unanswered question.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { isValidUrlSyntax } from "./chatClient.ts";
import type { ChatCitation, ChatDocumentCard, DocumentValidity } from "../types/chat.ts";

export const VALIDITY_LABELS: Record<DocumentValidity, string> = {
  in_force: "Còn hiệu lực",
  transitional: "Chuyển tiếp",
  to_verify: "Cần kiểm tra",
  superseded: "Hết hiệu lực",
};

export const DOC_TYPE_LABELS: Record<NonNullable<ChatDocumentCard["docType"]>, string> = {
  regulation: "Quy định",
  guide: "Hướng dẫn",
  form: "Biểu mẫu",
};

const SEPARATOR = /\s*(?:>|›)\s*/;

/** "2024-10-22" → "22/10/2024"; anything else is returned unchanged (or undefined). */
export function formatIsoDate(iso?: string): string | undefined {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso || undefined;
}

/** The last part of a section label: "Chương III > Điều 24. Xử lý kết quả" → "Điều 24. Xử lý…". */
export function lastSection(label?: string): string | undefined {
  const parts = (label ?? "").split(SEPARATOR).map((part) => part.trim()).filter(Boolean);
  return parts[parts.length - 1];
}

/** "Điều 24. Xử lý kết quả học tập" → "Điều 24"; other headings are shortened. */
export function sectionShort(label?: string, max = 28): string | undefined {
  const last = lastSection(label);
  if (!last) return undefined;
  const article = last.match(/^(Điều|Mục|Chương|Phần|Khoản)\s+[\dIVXLC]+[a-z]?/i);
  if (article) return article[0];
  return last.length > max ? `${last.slice(0, max - 1).trimEnd()}…` : last;
}

/** Pill of a citation under an answer: "QĐ 1835 · Điều 24" (title when the document has no number). */
export function citationPill(citation: ChatCitation): { name: string; where?: string } {
  const where = sectionShort(citation.sectionLabel) ?? citation.chapterSection;
  return { name: citation.shortName || citation.title, where };
}

/** "Trang 34–35" from the pages, or the API's page label. */
export function pageLabel(citation: ChatCitation): string | undefined {
  const pages = citation.pages ?? [];
  if (pages.length) {
    const low = Math.min(...pages);
    const high = Math.max(...pages);
    return low === high ? `Trang ${low}` : `Trang ${low}–${high}`;
  }
  return citation.page;
}

/** First cited page (the PDF opens there). */
export function firstPage(citation: ChatCitation): number | undefined {
  return citation.pages?.length ? Math.min(...citation.pages) : undefined;
}

/** "Khóa D16–D21", "Khóa D15 trở về trước", "Từ khóa D22" for a training regulation. */
export function cohortLabel(from?: number, to?: number): string | undefined {
  if (from === undefined && to === undefined) return undefined;
  if (!from) return to !== undefined ? `Khóa D${to} trở về trước` : undefined;
  if (to === undefined || to >= 99) return `Từ khóa D${from}`;
  return `Khóa D${from}–D${to}`;
}

/** "1835/QĐ-ĐHĐL · ban hành 22/10/2024". */
export function documentMeta(number?: string, issuedOn?: string): string | undefined {
  const date = formatIsoDate(issuedOn);
  return [number, date ? `ban hành ${date}` : undefined].filter(Boolean).join(" · ") || undefined;
}

/** The question asked again for a cohort: "… (khóa D15)", an earlier cohort mention replaced. */
export function questionForCohort(question: string, cohort: number): string {
  const stripped = question
    .replace(/\s*\((?:khóa|khoá)\s+D\d{2}\)\s*$/i, "")
    .replace(/\b(?:khóa|khoá)\s+D\d{2}\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return `${stripped} (khóa D${cohort})`;
}

/** New support request prefilled with the unanswered question (/candidate/support/new). */
export function supportRequestHref(question?: string, conversationId?: string | null): string {
  const params = new URLSearchParams();
  if (question) {
    params.set("subject", question.length > 120 ? `${question.slice(0, 117)}…` : question);
    params.set("body", question);
  }
  if (conversationId) params.set("conversation", conversationId);
  const query = params.toString();
  return `/candidate/support/new${query ? `?${query}` : ""}`;
}

/** Plain-text pieces with https links found in an answer (shown as links, never as HTML). */
export function splitLinks(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = [];
  const pattern = /https:\/\/[^\s<>"')\]]+/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const url = match[0].replace(/[.,;:]+$/, "");
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start) });
    parts.push(isValidUrlSyntax(url) ? { text: url, href: url } : { text: url });
    last = start + url.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
