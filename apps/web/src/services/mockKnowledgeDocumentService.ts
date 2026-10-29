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
import type {
  KnowledgeDocument,
  KnowledgeDocumentSampleInfo,
  KnowledgeFilterState,
  KnowledgeSortOption,
  UploadDetails,
} from "../types/knowledgeDocument.ts";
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
  // PDF, DOCX and images as in the design ("PDF 36 · DOCX 6 · Ảnh 3"), other formats together.
  const named = sorted.filter((item) => ["PDF", "DOCX", "Ảnh"].includes(item.label));
  const rest = sorted.filter((item) => !named.includes(item)).reduce((sum, item) => sum + item.count, 0);
  return rest > 0 ? [...named, { label: "Khác", count: rest }] : named;
}

/** Status as the list shows it: the sample stages of the design come before the API status. */
export function listStatus(doc: KnowledgeDocument): string {
  const stage = doc.sample?.stage;
  return stage === "review" || stage === "retired" ? stage : doc.status;
}

/** Last change shown in the "Cập nhật" column. */
function updatedAt(doc: KnowledgeDocument): number {
  return parseUploadedAt(doc.sample?.updatedAt ?? doc.uploadedAt);
}

/** "Sắp hết · còn 10 ngày" → 10; documents without an end date come last. */
function daysLeft(doc: KnowledgeDocument): number {
  const match = /còn (\d+) ngày/i.exec(doc.sample?.validity.note ?? "");
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
}

const DOC_TYPE_GROUPS: Record<string, string[]> = {
  decision: ["Quyết định", "Quy định", "Quy chế"],
  notice: ["Thông báo"],
  form: ["Biểu mẫu"],
};

function matchesDocType(doc: KnowledgeDocument, group: string | undefined): boolean {
  if (!group || group === "all") return true;
  const type = doc.sample?.docType;
  if (!type) return false;
  if (group === "other") return !Object.values(DOC_TYPE_GROUPS).flat().includes(type);
  return DOC_TYPE_GROUPS[group]?.includes(type) ?? false;
}

function matchesValidity(doc: KnowledgeDocument, validity: string | undefined): boolean {
  if (!validity || validity === "all") return true;
  const tone = doc.sample?.validity.tone;
  if (validity === "valid") return tone === "ok" || tone === "warning";
  if (validity === "expiring") return tone === "warning";
  return tone === "expired";
}

function matches(doc: KnowledgeDocument, filters: KnowledgeFilterState, query: string): boolean {
  return (
    (!query || searchKey(doc).includes(query)) &&
    (filters.category === "all" || doc.categoryId === filters.category) &&
    (filters.fileType === "all" || doc.fileType === filters.fileType) &&
    (filters.status === "all" || listStatus(doc) === filters.status) &&
    matchesDocType(doc, filters.docType) &&
    matchesValidity(doc, filters.validity)
  );
}

/** Bulk actions of the design that only the demo can carry out. */
export type DemoBulkAction = "run" | "review" | "retire";

export interface MockKnowledgeDocumentService extends KnowledgeDocumentService {
  /** Resolves with the number of documents changed. */
  bulkAction(ids: string[], action: DemoBulkAction): Promise<number>;
  /** Stores the metadata of the upload dialog that the API has no field for. */
  applyUploadDetails(id: string, details: UploadDetails): Promise<KnowledgeDocument>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Validity column of a document uploaded in the demo, from the dates typed in the dialog. */
function validityOf(details: UploadDetails, today: Date): KnowledgeDocumentSampleInfo["validity"] {
  if (details.noExpiry || !details.validTo) {
    return { label: `Từ ${details.validFrom || "ngày ban hành"}`, note: "Không thời hạn", tone: "ok" };
  }
  const days = Math.ceil((parseUploadedAt(details.validTo) - today.getTime()) / DAY_MS);
  const label = `${details.validFrom} – ${details.validTo}`;
  if (days < 0) return { label, note: "Đã hết hiệu lực", tone: "expired" };
  if (days <= 14) return { label, note: `Sắp hết · còn ${days} ngày`, tone: "warning" };
  return { label, note: `Còn ${days} ngày`, tone: "ok" };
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
      return (a: KnowledgeDocument, b: KnowledgeDocument) => updatedAt(a) - updatedAt(b);
    case "expiring":
      return (a: KnowledgeDocument, b: KnowledgeDocument) =>
        daysLeft(a) - daysLeft(b) || updatedAt(b) - updatedAt(a);
    case "name_asc":
      return byTitle;
    case "name_desc":
      return (a: KnowledgeDocument, b: KnowledgeDocument) => byTitle(b, a);
    case "size_asc":
      return (a: KnowledgeDocument, b: KnowledgeDocument) => a.fileSizeBytes - b.fileSizeBytes;
    case "size_desc":
      return (a: KnowledgeDocument, b: KnowledgeDocument) => b.fileSizeBytes - a.fileSizeBytes;
    default:
      return (a: KnowledgeDocument, b: KnowledgeDocument) => updatedAt(b) - updatedAt(a);
  }
}

export function createMockKnowledgeDocumentService(
  initial: KnowledgeDocument[] = INITIAL_KNOWLEDGE_DOCUMENTS,
  categories: KnowledgeCategoryOption[] = KNOWLEDGE_CATEGORIES,
  now: () => Date = () => new Date()
): MockKnowledgeDocumentService {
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

  /** Rows of the list: other moments of a sample (its own state screens) are left out. */
  function listed(): KnowledgeDocument[] {
    return documents.filter((doc) => !doc.sample?.hiddenFromList);
  }

  function replace(updated: KnowledgeDocument): KnowledgeDocument {
    documents = documents.map((doc) => (doc.id === updated.id ? updated : doc));
    return { ...updated };
  }

  return {
    async list(filters, page, pageSize) {
      const query = removeVietnameseAccents(filters.search.trim()).toLowerCase();
      const found = listed()
        .filter((doc) => matches(doc, filters, query))
        .sort(compare(filters.sortBy));
      const start = (page - 1) * pageSize;
      return {
        items: found.slice(start, start + pageSize).map((doc) => ({ ...doc })),
        total: found.length,
      };
    },

    async stats() {
      const rows = listed();
      const count = (status: string) => rows.filter((doc) => listStatus(doc) === status).length;
      const since = now().getTime() - WEEK_MS;
      const indexed = count("indexed");
      const processing = count("processing");
      const expiring = rows
        .filter((doc) => doc.sample?.validity.tone === "warning")
        .sort((a, b) => daysLeft(a) - daysLeft(b));
      const stages = new Map<string, number>();
      for (const doc of rows) {
        const stage = listStatus(doc) === "processing" ? doc.sample?.progress?.stage : undefined;
        if (stage) stages.set(stage, (stages.get(stage) ?? 0) + 1);
      }
      return {
        total: rows.length,
        addedLast7Days: rows.filter((doc) => parseUploadedAt(doc.uploadedAt) >= since).length,
        indexed,
        indexedPercent: formatPercent(indexed, rows.length),
        // Same meaning as the API mapping: "Chờ xử lý" covers waiting and running documents.
        pending: count("pending") + processing,
        processing,
        failed: count("failed"),
        formats: formatCounts(rows),
        expiringSoon: {
          count: expiring.length,
          note: expiring.length > 0 ? `Sớm nhất: còn ${daysLeft(expiring[0])} ngày` : "Không có văn bản nào",
        },
        review: count("review"),
        retired: count("retired"),
        processingStages: [...stages]
          .sort((a, b) => b[1] - a[1])
          .map(([stage, n]) => `${stage} ×${n}`)
          .join(" · "),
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

    async applyUploadDetails(id, details) {
      const doc = find(id);
      const isForm = details.docType === "Biểu mẫu";
      const attachments = details.attachmentsText.split(",").filter((name) => name.trim()).length;
      const sample: KnowledgeDocumentSampleInfo = {
        docNumber: details.docNumber.trim() || undefined,
        docType: details.docType,
        validity: validityOf(details, now()),
        chunks: null,
        updatedAt: formatNow(now()),
        relation: details.replaces
          ? `Thay thế ${details.replaces}`
          : attachments > 0
          ? `${attachments} biểu mẫu đính kèm`
          : undefined,
      };
      if (isForm) {
        return replace({ ...doc, status: "indexed", sample: { ...sample, stage: "attachment", statusNote: "Không embedding · chatbot gửi link tải" } });
      }
      if (details.afterUpload === "review") {
        return replace({ ...doc, status: "pending", sample: { ...sample, stage: "review", statusNote: "Chờ người duyệt của danh mục" } });
      }
      return replace({
        ...doc,
        status: "processing",
        sample: { ...sample, progress: { percent: 3, stage: "Tiếp nhận", note: "Tiếp nhận · vừa đưa vào hàng đợi" } },
      });
    },

    async bulkAction(ids, action) {
      let changed = 0;
      documents = documents.map((doc): KnowledgeDocument => {
        if (!ids.includes(doc.id) || !doc.sample) return doc;
        changed += 1;
        const sample = { ...doc.sample, updatedAt: formatNow(now()) };
        switch (action) {
          case "run":
            return {
              ...doc,
              status: "processing",
              errorMessage: undefined,
              sample: {
                ...sample,
                stage: undefined,
                progress: { percent: 3, stage: "Tiếp nhận", note: "Tiếp nhận · vừa đưa vào hàng đợi" },
              },
            };
          case "review":
            return {
              ...doc,
              status: "pending",
              sample: { ...sample, stage: "review", progress: undefined, statusNote: "Chờ người duyệt của danh mục" },
            };
          case "retire":
            return {
              ...doc,
              status: "indexed",
              sample: {
                ...sample,
                stage: "retired",
                progress: undefined,
                statusNote: `Đã gỡ ${doc.sample.chunks ?? 0} vector · giữ file gốc`,
                chunks: 0,
              },
            };
        }
      });
      return changed;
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
