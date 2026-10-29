import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  createMockKnowledgeDocumentService,
  listStatus,
} from "../src/services/mockKnowledgeDocumentService.ts";
import { INITIAL_KNOWLEDGE_DOCUMENTS } from "../src/data/knowledgeDocumentsMock.ts";
import { suggestUploadDetails } from "../src/data/uploadSuggestionsMock.ts";
import type { KnowledgeFilterState } from "../src/types/knowledgeDocument.ts";

const ALL: KnowledgeFilterState = {
  search: "",
  category: "all",
  fileType: "all",
  status: "all",
  sortBy: "newest",
};
const NOW = () => new Date(2026, 9, 29, 12, 0);
const service = () => createMockKnowledgeDocumentService(undefined, undefined, NOW);

describe("mock knowledge document service", () => {
  it("gives the figures of the list artboard", async () => {
    const stats = await service().stats();
    assert.equal(stats.total, 45);
    assert.equal(stats.indexed, 38);
    assert.equal(stats.processing, 3);
    assert.equal(stats.review, 2);
    assert.equal(stats.failed, 1);
    assert.equal(stats.retired, 1);
    assert.equal(stats.addedLast7Days, 6);
    assert.equal(stats.expiringSoon?.count, 4);
    assert.equal(stats.expiringSoon?.note, "Sớm nhất: còn 3 ngày");
    assert.equal(stats.processingStages, "Embedding ×2 · Trích xuất ×1");
    assert.equal(stats.formats?.[0].label, "PDF");
  });

  it("leaves the other moments of a sample out of the list", async () => {
    const page = await service().list(ALL, 1, 100);
    assert.equal(page.total, 45);
    assert.ok(!page.items.some((doc) => doc.id === "kdoc-16" || doc.id === "kdoc-17"));
    assert.ok(INITIAL_KNOWLEDGE_DOCUMENTS.some((doc) => doc.id === "kdoc-16"));
  });

  it("searches without accents and filters by stage, type and validity", async () => {
    const mock = service();
    const found = await mock.list({ ...ALL, search: "hoc bong nitori" }, 1, 10);
    assert.deepEqual(found.items.map((doc) => doc.id), ["kdoc-20"]);
    const review = await mock.list({ ...ALL, status: "review" }, 1, 50);
    assert.deepEqual(review.items.map((doc) => doc.id).sort(), ["kdoc-07", "kdoc-21"]);
    const forms = await mock.list({ ...ALL, docType: "form" }, 1, 50);
    assert.ok(forms.items.every((doc) => doc.sample?.docType === "Biểu mẫu"));
    const expiring = await mock.list({ ...ALL, validity: "expiring", sortBy: "expiring" }, 1, 50);
    assert.equal(expiring.items[0].id, "kdoc-28");
  });

  it("runs the demo bulk actions on the sample documents", async () => {
    const mock = service();
    assert.equal(await mock.bulkAction(["kdoc-01", "kdoc-02"], "retire"), 2);
    const doc = await mock.get("kdoc-01");
    assert.equal(listStatus(doc), "retired");
    assert.equal(doc.sample?.chunks, 0);
    assert.equal((await mock.stats()).retired, 3);
  });

  it("pre-fills and stores the upload metadata of the design", async () => {
    const details = suggestUploadDetails("3863-tb-hoc-bong-evn.pdf", "pdf", NOW());
    assert.equal(details.docNumber, "3863/TB-ĐHĐL");
    assert.equal(details.docType, "Thông báo");
    assert.ok(details.autoFilled.includes("docNumber"));
    assert.equal(suggestUploadDetails("Don_xin_hoc_bong.docx", "docx", NOW()).docType, "Biểu mẫu");

    const mock = service();
    const file = new Blob(["pdf"]);
    const created = await mock.upload({ file, fileName: "3863.pdf", title: "TB", categoryId: "cat-02" });
    const stored = await mock.applyUploadDetails(created.id, details);
    assert.equal(listStatus(stored), "review");
    assert.equal(stored.sample?.validity.tone, "ok");
    assert.equal((await mock.stats()).review, 3);
  });

  it("uploads, edits and deletes in memory only", async () => {
    const mock = service();
    const file = new Blob(["x".repeat(10)]);
    const created = await mock.upload({ file, fileName: "Mau.pdf", title: "Mẫu", categoryId: "cat-01" });
    assert.equal(created.status, "pending");
    await assert.rejects(
      mock.upload({ file, fileName: "Mau.pdf", title: "Mẫu", categoryId: "cat-01" }),
      { code: "duplicate_file" }
    );
    const edited = await mock.update(created, {
      title: " Mẫu mới ",
      description: "",
      categoryId: "cat-02",
      keywords: ["a", "A"],
    });
    assert.equal(edited.title, "Mẫu mới");
    assert.equal(edited.categoryName, "Học phí & học bổng");
    assert.deepEqual(edited.keywords, ["a"]);
    await mock.remove(created.id);
    await assert.rejects(mock.get(created.id), { status: 404 });
    // Another instance starts again from the sample documents.
    assert.equal((await service().stats()).total, 45);
  });
});
