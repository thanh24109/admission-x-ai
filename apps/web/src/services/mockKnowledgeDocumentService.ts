/**
 * In-memory stand-in for the knowledge document API, for demos of /admin/documents without data
 * in the database (NEXT_PUBLIC_KNOWLEDGE_DEMO=true). Same interface as the API client; works on
 * the sample documents of data/knowledgeDocumentsMock.ts and forgets changes on reload.
 * Plain TypeScript with relative imports so `node --test --experimental-strip-types` can run it.
 */

import { ApiError } from "../lib/apiClient.ts";
import { formatPercent, normalizeKeywords } from "../lib/knowledgeDocuments.ts";
import { removeVietnameseAccents } from "../lib/vietnameseText.ts";
import {
  INITIAL_KNOWLEDGE_DOCUMENTS,
  KNOWLEDGE_CATEGORIES,
  extractFileType,
  getDocumentTitle,
} from "../data/knowledgeDocumentsMock.ts";
import type { KnowledgeCategoryOption } from "../data/knowledgeDocumentsMock.ts";
import type { KnowledgeDocument, KnowledgeSortOption } from "../types/knowledgeDocument.ts";
import type { KnowledgeDocumentService } from "./knowledgeDocumentService.ts";

/** The sample PDF shipped with the app; the demo has no other file to show. */
const SAMPLE_FILE_URL = "/asset/sample-academic-document.pdf";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** "27/10/2026 11:40" → epoch ms (0 when unreadable). */
export function parseUploadedAt(value: string): number {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?/.exec(value);
  if (!match) return 0;
  const [, day, month, year, hour = "0", minute = "0"] = match;
  return new Date(+year, +month - 1, +day, +hour, +minute).getTime();
}

function formatNow(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

/** Documents per format, most common first. */
function formatCounts(documents: KnowledgeDocument[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const doc of documents) {
    const label = doc.fileType === "jpg" || doc.fileType === "png" ? "Ảnh" : doc.fileType?.toUpperCase() ?? "Khác";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const sorted = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  if (sorted.length <= 3) return sorted;
  // Two most common formats, the rest together, as in the design ("PDF 36 · DOCX 6 · Khác 3").
  const rest = sorted.slice(2).reduce((sum, item) => sum + item.count, 0);
  return [...sorted.slice(0, 2), { label: "Khác", count: rest }];
}

function searchKey(doc: KnowledgeDocument): string {
  const text = [doc.title, doc.filename, doc.description, ...(doc.keywords ?? [])].join(" ");
  return removeVietnameseAccents(text).toLowerCase();
}

function compare(sortBy: KnowledgeSortOption) {
  const byTitle = (a: KnowledgeDocument, b: KnowledgeDocument) =>
    getDocumentTitle(a).localeCompare(getDocumentTitle(b), "vi");
  switch (sortBy) {
    case "oldest":
      return (a: KnowledgeDocument, b: KnowledgeDocument) =>
        parseUploadedAt(a.uploadedAt) - parseUploadedAt(b.uploadedAt);
    case "name_asc":
      return byTitle;
    case "name_desc":
      return (a: KnowledgeDocument, b: KnowledgeDocument) => byTitle(b, a);
    case "size_asc":
      return (a: KnowledgeDocument, b: KnowledgeDocument) => a.fileSizeBytes - b.fileSizeBytes;
    case "size_desc":
      return (a: KnowledgeDocument, b: KnowledgeDocument) => b.fileSizeBytes - a.fileSizeBytes;
    default:
      return (a: KnowledgeDocument, b: KnowledgeDocument) =>
        parseUploadedAt(b.uploadedAt) - parseUploadedAt(a.uploadedAt);
  }
}

export function createMockKnowledgeDocumentService(
  initial: KnowledgeDocument[] = INITIAL_KNOWLEDGE_DOCUMENTS,
  categories: KnowledgeCategoryOption[] = KNOWLEDGE_CATEGORIES,
  now: () => Date = () => new Date()
): KnowledgeDocumentService {
  let documents = initial.map((doc) => ({ ...doc }));
  let nextId = 1;

  function find(id: string): KnowledgeDocument {
    const doc = documents.find((item) => item.id === id);
    if (!doc) throw new ApiError(404, "document_not_found", "Không tìm thấy tài liệu.");
    return doc;
  }

  function categoryName(id: string): string {
    const category = categories.find((item) => item.id === id);
    if (!category) throw new ApiError(422, "category_not_found", "Danh mục không tồn tại.");
    return category.name;
  }

  function replace(updated: KnowledgeDocument): KnowledgeDocument {
    documents = documents.map((doc) => (doc.id === updated.id ? updated : doc));
    return { ...updated };
  }

  return {
    async list(filters, page, pageSize) {
      const query = removeVietnameseAccents(filters.search.trim()).toLowerCase();
      const matches = documents
        .filter(
          (doc) =>
            (!query || searchKey(doc).includes(query)) &&
            (filters.category === "all" || doc.categoryId === filters.category) &&
            (filters.fileType === "all" || doc.fileType === filters.fileType) &&
            (filters.status === "all" || doc.status === filters.status)
        )
        .sort(compare(filters.sortBy));
      const start = (page - 1) * pageSize;
      return {
        items: matches.slice(start, start + pageSize).map((doc) => ({ ...doc })),
        total: matches.length,
      };
    },

    async stats() {
      const count = (status: KnowledgeDocument["status"]) =>
        documents.filter((doc) => doc.status === status).length;
      const since = now().getTime() - WEEK_MS;
      const indexed = count("indexed");
      const processing = count("processing");
      const expiring = documents.filter((doc) => doc.sample?.validity.tone === "warning");
      return {
        total: documents.length,
        addedLast7Days: documents.filter((doc) => parseUploadedAt(doc.uploadedAt) >= since).length,
        indexed,
        indexedPercent: formatPercent(indexed, documents.length),
        // Same meaning as the API mapping: "Chờ xử lý" covers waiting and running documents.
        pending: count("pending") + processing,
        processing,
        failed: count("failed"),
        formats: formatCounts(documents),
        expiringSoon: {
          count: expiring.length,
          note: expiring.length > 0 ? `${expiring.length} văn bản cần gia hạn hoặc thay thế` : "Không có văn bản nào",
        },
      };
    },

    async get(id) {
      return { ...find(id) };
    },

    async upload(input) {
      const fileType = extractFileType(input.fileName);
      if (fileType === "unsupported") {
        throw new ApiError(415, "unsupported_file_type", "Định dạng tệp không được hỗ trợ.");
      }
      if (documents.some((doc) => doc.filename === input.fileName && doc.fileSizeBytes === input.file.size)) {
        throw new ApiError(409, "duplicate_file", "Tệp này đã có trong kho tri thức.");
      }
      const created: KnowledgeDocument = {
        id: `kdoc-demo-${nextId++}`,
        title: input.title.trim() || undefined,
        filename: input.fileName,
        description: input.description?.trim() ?? "",
        categoryId: input.categoryId,
        categoryName: categoryName(input.categoryId),
        fileType,
        fileSizeBytes: input.file.size,
        status: "pending",
        uploadedAt: formatNow(now()),
        uploadedBy: "Bạn (bản demo)",
        keywords: normalizeKeywords(input.keywords ?? []),
      };
      documents = [created, ...documents];
      return { ...created };
    },

    async update(original, data) {
      const current = find(original.id);
      return replace({
        ...current,
        title: data.title.trim(),
        description: data.description.trim(),
        categoryId: data.categoryId,
        categoryName: categoryName(data.categoryId),
        keywords: normalizeKeywords(data.keywords),
      });
    },

    async bulkChangeCategory(ids, categoryId) {
      const name = categoryName(categoryId);
      let moved = 0;
      documents = documents.map((doc) => {
        if (!ids.includes(doc.id)) return doc;
        moved += 1;
        return { ...doc, categoryId, categoryName: name };
      });
      return moved;
    },

    async reprocess(id) {
      return replace({ ...find(id), status: "pending", errorMessage: undefined });
    },

    async fileUrl(id) {
      const doc = find(id);
      if (doc.fileType !== "pdf") {
        throw new ApiError(404, "file_not_found", "Bản demo chỉ có tệp PDF mẫu để xem và tải.");
      }
      return { url: doc.fileUrl ?? SAMPLE_FILE_URL, fileName: doc.filename };
    },

    async remove(id) {
      find(id);
      documents = documents.filter((doc) => doc.id !== id);
    },

    async bulkRemove(ids) {
      const before = documents.length;
      documents = documents.filter((doc) => !ids.includes(doc.id));
      return before - documents.length;
    },
  };
}

/** Shared by the list and detail pages so a change on one shows on the other until reload. */
export const demoKnowledgeDocumentService = createMockKnowledgeDocumentService();
