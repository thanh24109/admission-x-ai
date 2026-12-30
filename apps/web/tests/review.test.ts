import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  draftPages,
  formatSimilarity,
  infoProblems,
  parseCohort,
  reviewStep,
  toApiInfo,
  toDocumentReview,
  toReviewPreview,
  withSuggestion,
} from "../src/lib/review.ts";
import type { ApiReview } from "../src/lib/review.ts";
import { createReviewService } from "../src/services/reviewService.ts";

const API: ApiReview = {
  document_id: "doc-1",
  version_id: "ver-1",
  version_no: 2,
  extraction_status: "extracted",
  review_status: "needs_curation_review",
  index_status: "not_indexed",
  extracted_markdown: "# Học bổng\n\n<!-- page: 1 -->\n\nĐiểm 3,2",
  reviewed_markdown: "# Học bổng\n\n<!-- page: 1 -->\n\nĐiểm 3,20",
  sections: [
    {
      id: "s1",
      section_no: 1,
      heading: "Điều kiện",
      level: 2,
      parents: ["Học bổng khuyến khích học tập"],
      content: "Điểm 3,20",
      source_pages: [1],
      char_count: 9,
      decision: "keep",
      decided_at: null,
    },
    {
      id: "s2",
      section_no: 2,
      heading: "",
      level: 0,
      parents: [],
      content: "Liên hệ phòng CTSV",
      source_pages: [1],
      char_count: 18,
      decision: "exclude",
      decided_at: "2026-11-03T03:00:00Z",
    },
  ],
  events: [
    {
      stage: "extraction",
      action: "save",
      note: null,
      chars_before: 40,
      chars_after: 41,
      actor: { id: "u", full_name: "Quản trị viên" },
      created_at: "2026-11-03T02:15:00Z",
    },
  ],
  chunk_count: 0,
  info: {
    doc_type: "regulation",
    issuing_number: "1835/QĐ-ĐHĐL",
    doc_code: "qd-1835",
    issued_on: "2023-09-01",
    validity: "in_force",
    validity_note: null,
    cohort_from: 18,
    cohort_to: null,
  },
  supersedes: [{ id: "old-1", title: "Quy chế đào tạo 2019", doc_code: "qd-120", validity: "superseded" }],
};

describe("document review mapping", () => {
  it("has one review step for both review statuses", () => {
    assert.equal(reviewStep({ review_status: "needs_extraction_review", index_status: "not_indexed" }), "review");
    assert.equal(reviewStep({ review_status: "needs_curation_review", index_status: "not_indexed" }), "review");
    assert.equal(reviewStep({ review_status: "curation_approved", index_status: "indexing" }), "indexing");
    assert.equal(reviewStep({ review_status: "curation_approved", index_status: "indexed" }), "indexed");
    assert.equal(reviewStep({ review_status: "curation_approved", index_status: "index_failed" }), "index_failed");
    assert.equal(reviewStep({ review_status: "rejected", index_status: "not_indexed" }), "rejected");
    assert.equal(reviewStep({ review_status: "not_reviewed", index_status: "not_indexed" }), "waiting");
  });

  it("starts the editor from the saved edit and maps sections, events and info", () => {
    const review = toDocumentReview(API);
    assert.equal(review.markdown, API.reviewed_markdown);
    assert.equal(review.hasSavedEdit, true);
    assert.deepEqual(
      review.sections.map((s) => s.path),
      ["Học bổng khuyến khích học tập › Điều kiện", "(Phần mở đầu)"]
    );
    assert.equal(review.events[0].label, "Lưu chỉnh sửa nội dung");
    assert.equal(review.events[0].delta, "+1 ký tự");
    assert.equal(review.events[0].at, "03/11/2026 09:15");
    assert.equal(review.info.issuingNumber, "1835/QĐ-ĐHĐL");
    assert.equal(review.info.cohortFrom, "18");
    assert.equal(review.info.cohortTo, "");
    assert.deepEqual(review.info.supersedes, [{ id: "old-1", title: "Quy chế đào tạo 2019", docCode: "qd-120" }]);
    assert.equal(toDocumentReview({ ...API, reviewed_markdown: null }).markdown, API.extracted_markdown);
  });
});

describe("document info form", () => {
  const form = toDocumentReview(API).info;

  it("reads cohorts written as D18, k18 or 18", () => {
    assert.equal(parseCohort("D18"), 18);
    assert.equal(parseCohort(" k22 "), 22);
    assert.equal(parseCohort("18"), 18);
    assert.equal(parseCohort(""), null);
    assert.ok(Number.isNaN(parseCohort("khóa mới")));
  });

  it("sends the form as the API takes it", () => {
    assert.deepEqual(toApiInfo({ ...form, cohortFrom: "D18", validityNote: "  " }), {
      doc_type: "regulation",
      issuing_number: "1835/QĐ-ĐHĐL",
      issued_on: "2023-09-01",
      validity: "in_force",
      validity_note: null,
      cohort_from: 18,
      cohort_to: null,
      supersedes: ["old-1"],
    });
  });

  it("lists what stops the publication", () => {
    assert.deepEqual(infoProblems(form), []);
    assert.deepEqual(infoProblems({ ...form, issuingNumber: "abc" }), ["Số hiệu cần có dạng 1835/QĐ-ĐHĐL."]);
    assert.deepEqual(infoProblems({ ...form, cohortFrom: "D22", cohortTo: "D18" }), [
      "Khóa bắt đầu phải nhỏ hơn hoặc bằng khóa kết thúc.",
    ]);
    assert.deepEqual(infoProblems({ ...form, cohortTo: "mới" }), ["Khóa áp dụng ghi dạng D18 hoặc 18."]);
    assert.deepEqual(infoProblems({ ...form, issuingNumber: "" }), ["Cần số hiệu văn bản để ghi văn bản bị thay thế."]);
  });

  it("fills only the empty fields from the suggestion", () => {
    const empty = { ...form, docType: "" as const, issuingNumber: "", issuedOn: "" };
    const suggested = { ...form, docType: "guide" as const, issuingNumber: "15/TB-ĐHĐL", issuedOn: "2024-01-02" };
    assert.equal(withSuggestion(empty, suggested).issuingNumber, "15/TB-ĐHĐL");
    assert.equal(withSuggestion(form, suggested).issuingNumber, "1835/QĐ-ĐHĐL");
    assert.equal(withSuggestion(form, suggested).docType, "regulation");
  });

  it("finds the page markers of the draft", () => {
    assert.deepEqual(draftPages("# T\n\n<!-- page: 1 -->\n\na\n\n<!-- page: 3 -->\nb"), [1, 3]);
    assert.deepEqual(draftPages("không có trang"), []);
  });
});

describe("chunk preview", () => {
  it("names pages and paths of the chunks", () => {
    const preview = toReviewPreview({
      structure: "theo_dieu",
      chunks: [
        {
          position: 0,
          label: "Điều 1",
          heading_path: "Chương I › Điều 1. Phạm vi",
          body: "Quy chế này...",
          text: "Quy chế (số 1835/QĐ-ĐHĐL)\nĐiều 1\n\nQuy chế này...",
          page_from: 2,
          page_to: 3,
          char_count: 14,
          excluded: false,
        },
        {
          position: 1,
          label: "",
          heading_path: "",
          body: "Nơi nhận",
          text: "Nơi nhận",
          page_from: 9,
          page_to: 9,
          char_count: 8,
          excluded: true,
        },
      ],
      suggested: { ...API.info, issuing_number: null },
    });
    assert.equal(preview.structureLabel.length > 0, true);
    assert.deepEqual(
      preview.chunks.map((c) => [c.path, c.pages, c.excluded]),
      [
        ["Chương I › Điều 1. Phạm vi", "Trang 2–3", false],
        ["(Phần mở đầu)", "Trang 9", true],
      ]
    );
    assert.equal(preview.suggested.issuingNumber, "");
  });
});

describe("review service", () => {
  it("names the version in every change", async () => {
    const calls: { path: string; method?: string; body?: string }[] = [];
    const service = createReviewService(async (path, init) => {
      calls.push({ path, method: init?.method, body: init?.body as string | undefined });
      const body = path.endsWith("/preview") ? { structure: "tu_do", chunks: [], suggested: API.info } : API;
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const info = toDocumentReview(API).info;
    await service.save("doc-1", "ver-1", "# Sửa");
    await service.preview("doc-1", "ver-1", "# Sửa", info);
    await service.publish("doc-1", "ver-1", "# Sửa", [1], info);
    await service.reject("doc-1", "ver-1", "Sai trang");
    await service.reopenApproved("doc-1", "ver-1");
    assert.deepEqual(
      calls.map((c) => [c.method, c.path]),
      [
        ["PUT", "/api/v1/knowledge-documents/doc-1/review"],
        ["POST", "/api/v1/knowledge-documents/doc-1/review/preview"],
        ["POST", "/api/v1/knowledge-documents/doc-1/review/publish"],
        ["POST", "/api/v1/knowledge-documents/doc-1/review/reject"],
        ["POST", "/api/v1/knowledge-documents/doc-1/review/reopen"],
      ]
    );
    const published = JSON.parse(calls[2].body ?? "");
    assert.equal(published.version_id, "ver-1");
    assert.deepEqual(published.excluded, [1]);
    assert.deepEqual(published.info.supersedes, ["old-1"]);
    assert.equal(JSON.parse(calls[1].body ?? "").info.issuing_number, "1835/QĐ-ĐHĐL");
    assert.deepEqual(JSON.parse(calls[4].body ?? ""), { version_id: "ver-1" });
  });

  it("surfaces a version_changed refusal", async () => {
    const service = createReviewService(
      async () =>
        new Response(JSON.stringify({ detail: { code: "version_changed", message: "Đã có phiên bản mới." } }), {
          status: 409,
        })
    );
    await assert.rejects(service.save("doc-1", "ver-0", "x"), { code: "version_changed" });
  });
});

describe("chunks", () => {
  it("maps chunks and search results", async () => {
    const chunk = {
      id: "c1",
      chunk_no: 4,
      heading_path: "Học bổng › Điều kiện",
      content: "Điểm 3,2",
      source_pages: [1],
      char_count: 8,
      provider: "openai",
      model: "text-embedding-3-small",
      dimensions: 1536,
      created_at: "2026-11-03T03:00:00Z",
      similarity: 0.8234,
    };
    const calls: string[] = [];
    const service = createReviewService(async (path) => {
      calls.push(path);
      const body = path.endsWith("/search") ? { query: "điều kiện", min_similarity: 0.3, results: [chunk] } : [chunk];
      return new Response(JSON.stringify(body), { status: 200 });
    });
    const [listed] = await service.chunks("doc-1");
    assert.equal(listed.model, "openai · text-embedding-3-small · 1536 chiều");
    const found = await service.searchChunks("doc-1", "điều kiện");
    assert.equal(found.minSimilarity, 0.3);
    assert.equal(formatSimilarity(found.results[0].similarity ?? 0), "0,82");
    assert.deepEqual(calls, ["/api/v1/knowledge-documents/doc-1/chunks", "/api/v1/knowledge-documents/doc-1/chunks/search"]);
  });
});
