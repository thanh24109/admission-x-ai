/**
 * Student document library (/candidate/documents) over GET /api/v1/library/documents.
 *
 * API ↔ UI mapping, labels, accent-insensitive search and sorting (done here: a few dozen
 * documents), and the reading view: the version's Markdown split into pages and simple blocks
 * (headings, paragraphs, lists, tables) rendered as React elements, never as HTML.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { removeVietnameseAccents } from "./vietnameseText.ts";
import { splitMarkdownPages } from "./ingestion.ts";

export type LibraryValidity = "in_force" | "transitional" | "to_verify" | "superseded";
export type LibrarySort = "newest" | "oldest" | "title_asc" | "title_desc";

export interface ApiLibraryDocument {
  id: string;
  title: string;
  description: string;
  category: { id: string; name: string; slug: string };
  file_type: string | null;
  size_bytes: number | null;
  page_count: number | null;
  origin: string;
  doc_type: string | null;
  issuing_number: string | null;
  issued_on: string | null;
  posted_on: string | null;
  validity: string;
  validity_note: string | null;
  cohort_from: number | null;
  cohort_to: number | null;
  source_url: string | null;
  updated_at: string;
}

export interface ApiLibraryDetail extends ApiLibraryDocument {
  outline: { title: string; level: number; page: number | null }[];
  content: string | null;
  related: ApiLibraryDocument[];
}

export interface LibraryDocument {
  id: string;
  title: string;
  /** Short text for cards: the description, else the validity note, else the kind of document. */
  summary: string;
  categoryId: string;
  categoryName: string;
  fileType: string;
  fileLabel: string;
  /** Opened in the browser (PDF, images); other files are downloaded. */
  viewable: boolean;
  sizeText: string | null;
  pageCount: number | null;
  docTypeLabel: string | null;
  issuingNumber: string | null;
  issuedOn: string | null;
  postedOn: string | null;
  validity: LibraryValidity;
  validityNote: string | null;
  cohortText: string | null;
  sourceUrl: string | null;
  /** ISO date used for sorting: posted, else issued, else last update. */
  sortDate: string;
  searchKey: string;
}

export interface LibraryOutlineItem {
  title: string;
  level: number;
  page: number | null;
}

export interface LibraryPage {
  /** Page of the original file; null when the text was read in one go (no page markers). */
  page: number | null;
  blocks: MarkdownBlock[];
}

export interface LibraryDetail extends LibraryDocument {
  outline: LibraryOutlineItem[];
  pages: LibraryPage[];
  /** Plain text of each page, for highlighting quotes (see `findQuoteRanges`). */
  texts: PageText[];
  related: LibraryDocument[];
}

export interface PageText {
  page: number | null;
  text: string;
}

export interface LibraryCategory {
  id: string;
  name: string;
  count: number;
}

export type MarkdownBlock =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; header: string[]; rows: string[][] };

export const DOC_TYPE_LABELS: Record<string, string> = {
  regulation: "Quy chế – Quy định",
  guide: "Hướng dẫn",
  form: "Biểu mẫu",
};

export const VALIDITY_LABELS: Record<LibraryValidity, string> = {
  in_force: "Còn hiệu lực",
  transitional: "Áp dụng cho một số khóa",
  to_verify: "Cần kiểm tra lại",
  superseded: "Hết hiệu lực",
};

const VIEWABLE = new Set(["pdf", "jpg", "jpeg", "png"]);
const VALIDITIES = new Set<string>(["in_force", "transitional", "to_verify", "superseded"]);

/** "2024-10-22" → "22/10/2024"; null for anything else. */
export function formatIsoDate(value: string | null): string | null {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  return match ? `${match[3]}/${match[2]}/${match[1]}` : null;
}

export function formatFileSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** Cohorts a training regulation applies to: "Khóa D16 – D21", "Từ khóa D22", "Đến khóa D15". */
export function cohortText(from: number | null, to: number | null): string | null {
  if (from && to) return from === to ? `Khóa D${from}` : `Khóa D${from} – D${to}`;
  if (from) return `Từ khóa D${from}`;
  if (to) return `Đến khóa D${to}`;
  return null;
}

export function searchKey(text: string): string {
  return removeVietnameseAccents(text).toLowerCase().replace(/\s+/g, " ").trim();
}

function safeHttps(url: string | null): string | null {
  return url && /^https:\/\/[^\s]+$/i.test(url) ? url : null;
}

export function toLibraryDocument(api: ApiLibraryDocument): LibraryDocument {
  const fileType = (api.file_type ?? "").toLowerCase();
  const validity = (VALIDITIES.has(api.validity) ? api.validity : "in_force") as LibraryValidity;
  const docTypeLabel = api.doc_type ? (DOC_TYPE_LABELS[api.doc_type] ?? null) : null;
  // Imported descriptions start with the issuing number ("1835/QĐ-ĐHĐL · note"): shown elsewhere.
  let description = (api.description ?? "").trim();
  if (api.issuing_number && description.startsWith(api.issuing_number)) {
    description = description.slice(api.issuing_number.length).replace(/^\s*·\s*/, "").trim();
  }
  const summary =
    description ||
    (api.validity_note ?? "").trim() ||
    [docTypeLabel, api.category.name].filter(Boolean).join(" · ");
  return {
    id: api.id,
    title: api.title,
    summary,
    categoryId: api.category.id,
    categoryName: api.category.name,
    fileType,
    fileLabel: fileType ? fileType.toUpperCase() : "TỆP",
    viewable: VIEWABLE.has(fileType),
    sizeText: formatFileSize(api.size_bytes),
    pageCount: api.page_count && api.page_count > 0 ? api.page_count : null,
    docTypeLabel,
    issuingNumber: api.issuing_number,
    issuedOn: formatIsoDate(api.issued_on),
    postedOn: formatIsoDate(api.posted_on),
    validity,
    validityNote: api.validity_note,
    cohortText: cohortText(api.cohort_from, api.cohort_to),
    sourceUrl: safeHttps(api.source_url),
    sortDate: api.posted_on ?? api.issued_on ?? api.updated_at.slice(0, 10),
    searchKey: searchKey(
      [api.title, description, api.issuing_number, api.category.name, docTypeLabel]
        .filter(Boolean)
        .join(" "),
    ),
  };
}

const INLINE = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`/g;

/** Inline Markdown emphasis and code reduced to plain text. */
export function plainInline(text: string): string {
  return text
    .replace(INLINE, (_m, a, b, c) => a ?? b ?? c ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .trim();
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => plainInline(cell));
}

/** Simple Markdown → blocks: `#` headings, paragraphs, `-`/`1.` lists, pipe tables. */
export function markdownBlocks(markdown: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let table: string[][] | null = null;

  const flush = () => {
    if (paragraph.length) blocks.push({ kind: "paragraph", text: plainInline(paragraph.join(" ")) });
    if (list) blocks.push({ kind: "list", ...list });
    if (table && table.length) {
      const [header, ...rows] = table;
      blocks.push({ kind: "table", header, rows });
    }
    paragraph = [];
    list = null;
    table = null;
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^<!--.*-->$/.test(line)) {
      flush();
      continue;
    }
    if (line.startsWith("|")) {
      if (!table) flush();
      if (/^\|?\s*:?-{2,}/.test(line)) continue; // separator row
      table = table ?? [];
      table.push(tableCells(line));
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1].length, text: plainInline(heading[2]) });
      continue;
    }
    const item = /^(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(line);
    if (item) {
      const ordered = Boolean(item[2]);
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push(plainInline(item[3]));
      continue;
    }
    if (list || table) flush();
    paragraph.push(line);
  }
  flush();
  return blocks.filter((block) => block.kind !== "paragraph" || block.text);
}

/** The version's Markdown as pages of blocks (one page when it has no page markers). */
export function contentPages(content: string | null, title?: string): LibraryPage[] {
  if (!content || !content.trim()) return [];
  const byPage = splitMarkdownPages(content);
  if (byPage.size === 0) {
    // Without markers the first "# title" line repeats the document title: dropped.
    const body = content.replace(/^\s*#\s+.*(\r?\n|$)/, "");
    const blocks = markdownBlocks(body);
    return blocks.length ? [{ page: null, blocks }] : [];
  }
  const pages: LibraryPage[] = [];
  for (const [page, text] of [...byPage.entries()].sort((a, b) => a[0] - b[0])) {
    const blocks = markdownBlocks(text).filter(
      (block) => !(title && block.kind === "heading" && block.level === 1 && block.text === title),
    );
    if (blocks.length) pages.push({ page, blocks });
  }
  return pages;
}

/** Markdown as readable plain text: no markers, heading hashes, emphasis or table rulers. */
export function plainPageText(markdown: string): string {
  return markdown
    .split(/\r?\n/)
    .filter((line) => !/^\s*<!--.*-->\s*$/.test(line) && !/^\s*\|?\s*:?-{2,}[-|:\s]*$/.test(line))
    .map((line) => line.replace(/^\s*#{1,6}\s+/, "").replace(/\*\*|__/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Plain text of each page (one entry with page null when the text has no page markers). */
export function pageTexts(content: string | null, title?: string): PageText[] {
  if (!content || !content.trim()) return [];
  const byPage = splitMarkdownPages(content);
  if (byPage.size === 0) {
    const text = plainPageText(content.replace(/^\s*#\s+.*(\r?\n|$)/, ""));
    return text ? [{ page: null, text }] : [];
  }
  const dropTitle = (text: string) =>
    title && text.startsWith(title) ? text.slice(title.length).trimStart() : text;
  return [...byPage.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([page, text]) => ({ page, text: dropTitle(plainPageText(text)) }))
    .filter((entry) => entry.text);
}

const QUOTE_IGNORED = new Set(["*", "`", "#"]);

/**
 * Where a quote is in a text, as [start, end) ranges of the text. Quotes are verbatim in the
 * passage the answer used, but the text may differ in line breaks, spaces and Markdown emphasis:
 * both sides are compared without them. A quote made of pieces joined by " … " gives one range
 * per piece found, in order; pieces of 3 characters or less are ignored.
 */
export function findQuoteRanges(text: string, quote: string | undefined): [number, number][] {
  if (!text || !quote) return [];
  // Normalised text with the index in `text` of every kept character.
  let norm = "";
  const at: number[] = [];
  let space = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (QUOTE_IGNORED.has(ch)) continue;
    if (/\s/.test(ch)) {
      space = norm.length > 0;
      continue;
    }
    if (space) {
      norm += " ";
      at.push(i);
      space = false;
    }
    norm += ch.toLowerCase();
    at.push(i);
  }
  const normalise = (value: string) =>
    [...value]
      .filter((ch) => !QUOTE_IGNORED.has(ch))
      .join("")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  const ranges: [number, number][] = [];
  let from = 0;
  for (const piece of quote.split(/\s…\s|\s\.\.\.\s/)) {
    const needle = normalise(piece);
    if (needle.length <= 3) continue;
    const found = norm.indexOf(needle, from);
    if (found < 0) continue;
    ranges.push([at[found], at[found + needle.length - 1] + 1]);
    from = found + needle.length;
  }
  return ranges;
}

export function toLibraryDetail(api: ApiLibraryDetail): LibraryDetail {
  return {
    ...toLibraryDocument(api),
    outline: (api.outline ?? [])
      .filter((item) => item.title?.trim())
      .map((item) => ({
        title: item.title.trim(),
        level: Math.min(Math.max(item.level || 1, 1), 4),
        page: item.page && item.page > 0 ? item.page : null,
      })),
    pages: contentPages(api.content, api.title),
    texts: pageTexts(api.content, api.title),
    related: (api.related ?? []).map(toLibraryDocument),
  };
}

/** Categories present in the list with their document counts, largest first. */
export function libraryCategories(documents: LibraryDocument[]): LibraryCategory[] {
  const byId = new Map<string, LibraryCategory>();
  for (const doc of documents) {
    const entry = byId.get(doc.categoryId) ?? { id: doc.categoryId, name: doc.categoryName, count: 0 };
    entry.count += 1;
    byId.set(doc.categoryId, entry);
  }
  return [...byId.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
}

export interface LibraryFilter {
  query: string;
  categoryId: string | null;
  docType: string | null;
  sort: LibrarySort;
}

export function filterLibrary(documents: LibraryDocument[], filter: LibraryFilter): LibraryDocument[] {
  const words = searchKey(filter.query).split(" ").filter(Boolean);
  const docTypeLabel = filter.docType ? DOC_TYPE_LABELS[filter.docType] : null;
  const result = documents.filter(
    (doc) =>
      (!filter.categoryId || doc.categoryId === filter.categoryId) &&
      (!docTypeLabel || doc.docTypeLabel === docTypeLabel) &&
      words.every((word) => doc.searchKey.includes(word)),
  );
  const byTitle = (a: LibraryDocument, b: LibraryDocument) => a.title.localeCompare(b.title, "vi");
  result.sort((a, b) => {
    switch (filter.sort) {
      case "title_asc":
        return byTitle(a, b);
      case "title_desc":
        return byTitle(b, a);
      case "oldest":
        return a.sortDate.localeCompare(b.sortDate) || byTitle(a, b);
      default:
        return b.sortDate.localeCompare(a.sortDate) || byTitle(a, b);
    }
  });
  return result;
}
