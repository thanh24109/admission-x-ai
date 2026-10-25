/**
 * Mapping for the document category API (/api/v1/document-categories).
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import type { CategoryFormData, DocumentCategory } from "../types/documentCategory.ts";

export interface ApiDocumentCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  document_count: number;
  created_at: string;
  updated_at: string;
}

export function toDocumentCategory(api: ApiDocumentCategory): DocumentCategory {
  return {
    id: api.id,
    name: api.name,
    slug: api.slug,
    description: api.description,
    documentCount: api.document_count,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
  };
}

/** Collapse inner whitespace like the API does, so comparisons match what is stored. */
export function normalizeName(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).join(" ");
}

export function toCreatePayload(data: CategoryFormData): Record<string, string> {
  return { name: normalizeName(data.name), description: data.description.trim() };
}

/** Body of PATCH: only the fields that differ from `original`. */
export function toUpdatePayload(
  data: CategoryFormData,
  original: DocumentCategory
): Record<string, string> {
  const next = toCreatePayload(data);
  const changes: Record<string, string> = {};
  if (next.name !== original.name) changes.name = next.name;
  if (next.description !== original.description) changes.description = next.description;
  return changes;
}
