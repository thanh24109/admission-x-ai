// Knowledge entries of /admin/community/content (sample data, kept in the page's state).
import { removeVietnameseAccents } from "./vietnameseText.ts";

export interface CommunityEntry {
  id: string;
  title: string;
  content: string;
  dataset: string;
  tags: string[];
}

export interface EntryDraft {
  title: string;
  content: string;
  dataset: string;
  /** As typed, separated by commas. */
  tags: string;
}

export const TITLE_MAX = 150;
export const CONTENT_MAX = 2000;

const searchable = (text: string) => removeVietnameseAccents(text).toLowerCase();

/** Entries of the dataset ("" = all) that contain every searched word, accents ignored. */
export function filterEntries(
  entries: CommunityEntry[],
  query: string,
  dataset: string
): CommunityEntry[] {
  const words = searchable(query).split(/\s+/).filter(Boolean);
  return entries.filter((entry) => {
    if (dataset && entry.dataset !== dataset) return false;
    const text = searchable([entry.title, entry.content, entry.dataset, ...entry.tags].join(" "));
    return words.every((word) => text.includes(word));
  });
}

export function parseTags(text: string): string[] {
  return [...new Set(text.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

export type EntryErrors = Partial<Record<"title" | "content", string>>;

/** `id`: the entry being edited, so that it is not its own duplicate. */
export function validateEntry(
  draft: EntryDraft,
  entries: CommunityEntry[],
  id: string | null
): EntryErrors {
  const errors: EntryErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = "Hãy nhập tiêu đề.";
  else if (entries.some((e) => e.id !== id && e.title.toLowerCase() === title.toLowerCase())) {
    errors.title = "Đã có tài liệu dùng tiêu đề này.";
  }
  if (!draft.content.trim()) errors.content = "Hãy nhập nội dung.";
  return errors;
}

export function toEntry(draft: EntryDraft, id: string): CommunityEntry {
  return {
    id,
    title: draft.title.trim(),
    content: draft.content.trim(),
    dataset: draft.dataset,
    tags: parseTags(draft.tags),
  };
}
