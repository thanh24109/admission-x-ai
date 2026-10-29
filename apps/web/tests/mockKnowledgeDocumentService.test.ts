import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  createMockKnowledgeDocumentService,
  parseUploadedAt,
} from "../src/services/mockKnowledgeDocumentService.ts";
import { INITIAL_KNOWLEDGE_DOCUMENTS } from "../src/data/knowledgeDocumentsMock.ts";
import type { KnowledgeFilterState } from "../src/types/knowledgeDocument.ts";

const ALL: KnowledgeFilterState = {
  search: "",
  category: "all",
  fileType: "all",
  status: "all",
  sortBy: "newest",
};
const NOW = () => new Date(2026, 9, 29, 12, 0);

describe("mock knowledge document service", () => {
  it("pages the sample documents newest first", async () => {
    const service = createMockKnowledgeDocumentService(undefined, undefined, NOW);
    const page = await service.list(ALL, 1, 5);
    assert.equal(page.total, INITIAL_KNOWLEDGE_DOCUMENTS.length);
    assert.equal(page.items.length, 5);
    const times = page.items.map((doc) => parseUploadedAt(doc.uploadedAt));
    assert.deepEqual(times, [...times].sort((a, b) => b - a));
  });

  it("searches without accents and filters by status", async () => {
    const service = createMockKnowledgeDocumentService(undefined, undefined, NOW);
    const found = await service.list({ ...ALL, search: "hoc bong nitori" }, 1, 10);
    assert.deepEqual(found.items.map((doc) => doc.id), ["kdoc-20"]);
    const failed = await service.list({ ...ALL, status: "failed" }, 1, 50);
    assert.ok(failed.items.length > 0 && failed.items.every((doc) => doc.status === "failed"));
  });

  it("counts stats like the API mapping", async () => {
    const service = createMockKnowledgeDocumentService(undefined, undefined, NOW);
    const stats = await service.stats();
    const count = (status: string) => INITIAL_KNOWLEDGE_DOCUMENTS.filter((d) => d.status === status).length;
    assert.equal(stats.total, INITIAL_KNOWLEDGE_DOCUMENTS.length);
    assert.equal(stats.pending, count("pending") + count("processing"));
    assert.ok(stats.addedLast7Days >= 1);
    // Sample-only figures of the design: formats and validity ending soon.
    assert.equal(stats.formats?.[0].label, "PDF");
    assert.equal(stats.expiringSoon?.count, 1);
  });

  it("uploads, edits and deletes in memory only", async () => {
    const service = createMockKnowledgeDocumentService(undefined, undefined, NOW);
    const file = new Blob(["x".repeat(10)]);
    const created = await service.upload({ file, fileName: "Mau.pdf", title: "Mẫu", categoryId: "cat-01" });
    assert.equal(created.status, "pending");
    await assert.rejects(
      service.upload({ file, fileName: "Mau.pdf", title: "Mẫu", categoryId: "cat-01" }),
      { code: "duplicate_file" }
    );
    const edited = await service.update(created, {
      title: " Mẫu mới ",
      description: "",
      categoryId: "cat-02",
      keywords: ["a", "A"],
    });
    assert.equal(edited.title, "Mẫu mới");
    assert.equal(edited.categoryName, "Học phí & học bổng");
    assert.deepEqual(edited.keywords, ["a"]);
    await service.remove(created.id);
    await assert.rejects(service.get(created.id), { status: 404 });
    // Another instance starts again from the sample documents.
    const fresh = createMockKnowledgeDocumentService(undefined, undefined, NOW);
    assert.equal((await fresh.stats()).total, INITIAL_KNOWLEDGE_DOCUMENTS.length);
  });
});
