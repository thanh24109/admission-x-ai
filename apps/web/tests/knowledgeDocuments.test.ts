import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError } from "../src/lib/apiClient.ts";
import {
  buildListQuery,
  formatPercent,
  normalizeKeywords,
  toKnowledgeDocument,
  toStatsData,
  toUpdatePayload,
  toUploadForm,
  totalPages,
} from "../src/lib/knowledgeDocuments.ts";
import type { ApiKnowledgeDocument } from "../src/lib/knowledgeDocuments.ts";
import { createKnowledgeDocumentService } from "../src/services/knowledgeDocumentService.ts";
import type { KnowledgeFilterState } from "../src/types/knowledgeDocument.ts";

const API_DOCUMENT: ApiKnowledgeDocument = {
  id: "0d3f6b7e-2a41-4c1f-9b0e-5f8a2c1d7e90",
  title: "Quy chế đào tạo 2026",
  description: "",
  keywords: ["tín chỉ"],
  category: { id: "5b0c3f0e-1d2a-4f55-9a77-0c6a7f1b2c3d", name: "Quy chế đào tạo" },
  file_name: "Quy chế đào tạo.pdf",
  file_type: "pdf",
  mime_type: "application/pdf",
  size_bytes: 1468006,
  processing_status: "pending",
  processing_error: null,
  extraction_status: "uploaded",
  review_status: "not_reviewed",
  index_status: "not_indexed",
  page_count: null,
  current_version_id: null,
  uploaded_by: { id: "u1", full_name: "Quản trị viên" },
  created_at: "2026-10-25T13:00:00Z",
  updated_at: "2026-10-25T13:00:00Z",
};

const FILTERS: KnowledgeFilterState = {
  search: "",
  category: "all",
  fileType: "all",
  status: "all",
  sortBy: "newest",
};

function json(status: number, body: unknown): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("knowledge document mapping", () => {
  it("maps an API document to the table row", () => {
    const doc = toKnowledgeDocument(API_DOCUMENT);
    assert.equal(doc.title, "Quy chế đào tạo 2026");
    assert.equal(doc.filename, "Quy chế đào tạo.pdf");
    assert.equal(doc.categoryId, API_DOCUMENT.category.id);
    assert.equal(doc.categoryName, "Quy chế đào tạo");
    assert.equal(doc.fileType, "pdf");
    assert.equal(doc.fileSizeBytes, 1468006);
    assert.equal(doc.status, "pending");
    assert.equal(doc.uploadedAt, "25/10/2026 20:00"); // Vietnam time
    assert.equal(doc.errorMessage, undefined);
    assert.equal(doc.uploadedBy, "Quản trị viên");
  });

  it("keeps a document without a file readable", () => {
    const doc = toKnowledgeDocument({
      ...API_DOCUMENT,
      file_name: null,
      file_type: null,
      size_bytes: null,
      processing_status: "failed",
      processing_error: "OCR lỗi",
      uploaded_by: null,
    });
    assert.equal(doc.filename, "");
    assert.equal(doc.fileType, null);
    assert.equal(doc.fileSizeBytes, 0);
    assert.equal(doc.errorMessage, "OCR lỗi");
    assert.equal(doc.uploadedBy, undefined);
  });

  it("derives the statistics cards", () => {
    const stats = toStatsData({
      total: 248,
      indexed: 236,
      processing: 3,
      pending: 5,
      failed: 4,
      added_last_7_days: 12,
    });
    assert.deepEqual(stats, {
      total: 248,
      addedLast7Days: 12,
      indexed: 236,
      indexedPercent: "95,2%",
      pending: 8,
      processing: 3,
      failed: 4,
    });
    assert.equal(formatPercent(0, 0), "0%");
    assert.equal(formatPercent(1, 2), "50%");
  });

  it("builds the list query from the filters", () => {
    assert.equal(buildListQuery(FILTERS, 1, 5).toString(), "page=1&page_size=5");
    const query = buildListQuery(
      {
        search: "  học phí ",
        category: "cat-uuid",
        fileType: "png",
        status: "failed",
        sortBy: "name_asc",
      },
      3,
      5
    );
    assert.equal(
      query.toString(),
      "page=3&page_size=5&q=h%E1%BB%8Dc+ph%C3%AD&category_id=cat-uuid&file_type=png&status=failed&sort=name_asc"
    );
    assert.equal(totalPages(0, 5), 1);
    assert.equal(totalPages(11, 5), 3);
  });
});

describe("knowledge document service: list and stats", () => {
  it("lists a page through authFetch", async () => {
    const calls: string[] = [];
    const service = createKnowledgeDocumentService(async (path) => {
      calls.push(path);
      return json(200, { items: [API_DOCUMENT], total: 11, page: 2, page_size: 5 });
    });
    const page = await service.list({ ...FILTERS, status: "pending" }, 2, 5);
    assert.deepEqual(calls, ["/api/v1/knowledge-documents?page=2&page_size=5&status=pending"]);
    assert.equal(page.total, 11);
    assert.equal(page.items[0].title, "Quy chế đào tạo 2026");
  });

  it("reads the statistics", async () => {
    const service = createKnowledgeDocumentService(async (path) => {
      assert.equal(path, "/api/v1/knowledge-documents/stats");
      return json(200, {
        total: 2,
        indexed: 1,
        processing: 0,
        pending: 1,
        failed: 0,
        added_last_7_days: 2,
      });
    });
    const stats = await service.stats();
    assert.equal(stats.indexedPercent, "50%");
    assert.equal(stats.pending, 1);
  });

  it("turns API and network errors into ApiError", async () => {
    const forbidden = createKnowledgeDocumentService(async () =>
      json(403, { detail: { code: "forbidden", message: "Bạn không có quyền." } })
    );
    await assert.rejects(forbidden.stats(), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, 403);
      assert.equal(error.message, "Bạn không có quyền.");
      return true;
    });
    const offline = createKnowledgeDocumentService(async () => {
      throw new TypeError("Failed to fetch");
    });
    await assert.rejects(offline.list(FILTERS, 1, 5), (error: unknown) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.code, "network_error");
      return true;
    });
  });
});

describe("knowledge document writes", () => {
  const original = toKnowledgeDocument(API_DOCUMENT);

  it("sends only the fields that changed", () => {
    assert.deepEqual(
      toUpdatePayload(original, {
        title: "Quy chế đào tạo 2026",
        description: "",
        categoryId: original.categoryId,
        keywords: [" tín chỉ "],
      }),
      {}
    );
    assert.deepEqual(
      toUpdatePayload(original, {
        title: "  Quy chế   mới ",
        description: " Mô tả ",
        categoryId: "other-category",
        keywords: ["Tín chỉ", "tín chỉ", "học phần"],
      }),
      {
        title: "Quy chế mới",
        description: "Mô tả",
        category_id: "other-category",
        keywords: ["Tín chỉ", "học phần"],
      }
    );
    assert.deepEqual(normalizeKeywords(["  a  b ", "A B", ""]), ["a b"]);
  });

  it("builds the multipart upload form", () => {
    const form = toUploadForm({
      file: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
      fileName: "Quy chế.pdf",
      title: " Quy chế 2026 ",
      categoryId: "cat-1",
      keywords: ["a", "A", "b"],
    });
    const file = form.get("file");
    assert.ok(file instanceof File);
    assert.equal(file.name, "Quy chế.pdf");
    assert.equal(form.get("title"), "Quy chế 2026");
    assert.equal(form.get("category_id"), "cat-1");
    assert.equal(form.get("keywords"), "a,b");
    assert.equal(form.get("description"), null);
  });

  it("uploads with FormData and no JSON content type", async () => {
    let seen: RequestInit | undefined;
    const service = createKnowledgeDocumentService(async (path, init) => {
      assert.equal(path, "/api/v1/knowledge-documents");
      seen = init;
      return json(201, API_DOCUMENT);
    });
    const created = await service.upload({
      file: new Blob(["%PDF-1.4"]),
      fileName: "a.pdf",
      title: "A",
      categoryId: "cat-1",
    });
    assert.equal(seen?.method, "POST");
    assert.ok(seen?.body instanceof FormData);
    assert.equal(seen?.headers, undefined); // the browser sets the multipart boundary
    assert.equal(created.id, API_DOCUMENT.id);
  });

  it("surfaces upload refusals with the server's message", async () => {
    const service = createKnowledgeDocumentService(async () =>
      json(409, {
        detail: {
          code: "duplicate_file",
          message: 'Tệp này đã có trong kho tri thức với tiêu đề "Quy chế".',
          document_id: "x",
        },
      })
    );
    await assert.rejects(
      service.upload({ file: new Blob(["x"]), fileName: "a.pdf", title: "A", categoryId: "c" }),
      (error: unknown) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.code, "duplicate_file");
        assert.match(error.message, /đã có trong kho tri thức/);
        return true;
      }
    );
  });

  it("calls the action endpoints", async () => {
    const calls: Array<[string, string | undefined, unknown]> = [];
    const service = createKnowledgeDocumentService(async (path, init) => {
      calls.push([path, init?.method, init?.body ? JSON.parse(String(init.body)) : undefined]);
      if (path.endsWith("/download?inline=true") || path.endsWith("/download")) {
        return json(200, { url: "https://signed", expires_in: 300, file_name: "Quy chế.pdf" });
      }
      if (path.includes("/bulk/")) return json(200, { affected: 2 });
      if (init?.method === "DELETE") return json(204, null);
      // POST /reprocess queues an extraction and answers with the document, version and job.
      if (path.endsWith("/reprocess")) return json(202, { document: API_DOCUMENT, version: {}, job: {} });
      return json(200, { ...API_DOCUMENT, title: "Mới" });
    });

    assert.equal(
      await service.update(original, {
        title: original.title,
        description: "",
        categoryId: original.categoryId,
        keywords: ["tín chỉ"],
      }),
      original
    ); // nothing changed: no request
    const updated = await service.update(original, {
      title: "Mới",
      description: "",
      categoryId: original.categoryId,
      keywords: ["tín chỉ"],
    });
    assert.equal(updated.title, "Mới");
    assert.equal(await service.bulkChangeCategory(["a", "b"], "cat-2"), 2);
    assert.equal((await service.reprocess("a")).id, API_DOCUMENT.id);
    assert.deepEqual(await service.fileUrl("a", true), {
      url: "https://signed",
      fileName: "Quy chế.pdf",
    });
    await service.fileUrl("a");
    await service.remove("a");
    assert.equal(await service.bulkRemove(["a", "b"]), 2);

    const base = "/api/v1/knowledge-documents";
    assert.deepEqual(calls, [
      [`${base}/${original.id}`, "PATCH", { title: "Mới" }],
      [`${base}/bulk/category`, "POST", { ids: ["a", "b"], category_id: "cat-2" }],
      [`${base}/a/reprocess`, "POST", undefined],
      [`${base}/a/download?inline=true`, undefined, undefined],
      [`${base}/a/download`, undefined, undefined],
      [`${base}/a`, "DELETE", undefined],
      [`${base}/bulk/delete`, "POST", { ids: ["a", "b"] }],
    ]);
  });
});
