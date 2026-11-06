import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { curationSummary, formatSimilarity, reviewStep, toDocumentReview } from "../src/lib/review.ts";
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
};

describe("document review mapping", () => {
  it("picks the step from the review and index statuses", () => {
    assert.equal(reviewStep({ review_status: "needs_extraction_review", index_status: "not_indexed" }), "extraction");
    assert.equal(reviewStep({ review_status: "needs_curation_review", index_status: "not_indexed" }), "curation");
    assert.equal(reviewStep({ review_status: "curation_approved", index_status: "indexing" }), "indexing");
    assert.equal(reviewStep({ review_status: "curation_approved", index_status: "indexed" }), "indexed");
    assert.equal(reviewStep({ review_status: "not_reviewed", index_status: "not_indexed" }), "waiting");
  });

  it("starts the editor from the saved edit and maps sections and events", () => {
    const review = toDocumentReview(API);
    assert.equal(review.markdown, API.reviewed_markdown);
    assert.equal(review.hasSavedEdit, true);
    assert.deepEqual(
      review.sections.map((s) => s.path),
      ["Học bổng khuyến khích học tập › Điều kiện", "(Phần mở đầu)"]
    );
    assert.equal(review.events[0].label, "Lưu chỉnh sửa bản trích xuất");
    assert.equal(review.events[0].delta, "+1 ký tự");
    assert.equal(review.events[0].at, "03/11/2026 09:15");
    assert.deepEqual(curationSummary(review.sections), { kept: 1, excluded: 1, keptChars: 9 });
    assert.equal(toDocumentReview({ ...API, reviewed_markdown: null }).markdown, API.extracted_markdown);
  });
});

describe("review service", () => {
  it("names the version in every change", async () => {
    const calls: { path: string; method?: string; body?: string }[] = [];
    const service = createReviewService(async (path, init) => {
      calls.push({ path, method: init?.method, body: init?.body as string | undefined });
      return new Response(JSON.stringify(API), { status: 200 });
    });
    await service.approve("doc-1", "ver-1");
    await service.approve("doc-1", "ver-1", "# Sửa");
    await service.decide("doc-1", "ver-1", { s2: "exclude" });
    await service.approveCuration("doc-1", "ver-1");
    await service.reopenApproved("doc-1", "ver-1", "curation");
    assert.deepEqual(
      calls.map((c) => [c.method, c.path]),
      [
        ["POST", "/api/v1/knowledge-documents/doc-1/review/approve"],
        ["POST", "/api/v1/knowledge-documents/doc-1/review/approve"],
        ["PUT", "/api/v1/knowledge-documents/doc-1/sections"],
        ["POST", "/api/v1/knowledge-documents/doc-1/curation/approve"],
        ["POST", "/api/v1/knowledge-documents/doc-1/review/reopen"],
      ]
    );
    assert.deepEqual(JSON.parse(calls[4].body ?? ""), { version_id: "ver-1", target: "curation" });
    assert.deepEqual(JSON.parse(calls[0].body ?? ""), { version_id: "ver-1" });
    assert.deepEqual(JSON.parse(calls[1].body ?? ""), { version_id: "ver-1", markdown: "# Sửa" });
    assert.deepEqual(JSON.parse(calls[2].body ?? ""), {
      version_id: "ver-1",
      decisions: [{ id: "s2", decision: "exclude" }],
    });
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
