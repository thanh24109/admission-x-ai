import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  canStartExtraction,
  extractActionLabel,
  formatPageRanges,
  jobsMatching,
  needsGemini,
  parsePageRanges,
  toExtractionPreview,
  lifecycleFromPipeline,
  pagesForGemini,
  pipelineStage,
  splitMarkdownPages,
  toPipelineExtraction,
  toPipelineJob,
} from "../src/lib/ingestion.ts";
import type { ApiExtraction, ApiJob } from "../src/lib/ingestion.ts";
import { toKnowledgeDocument } from "../src/lib/knowledgeDocuments.ts";
import type { ApiKnowledgeDocument } from "../src/lib/knowledgeDocuments.ts";
import { ApiError, readError } from "../src/lib/apiClient.ts";
import { confirmationNeeded, createIngestionService } from "../src/services/ingestionService.ts";
import type { DocumentPipelineState } from "../src/types/knowledgeDocument.ts";

const STATE: DocumentPipelineState = {
  extractionStatus: "uploaded",
  reviewStatus: "not_reviewed",
  indexStatus: "not_indexed",
  pageCount: null,
  currentVersionId: null,
};

const JOB: ApiJob = {
  id: "job-1",
  document_id: "doc-1",
  version_id: "ver-1",
  stage: "extract",
  status: "running",
  attempts: 1,
  max_attempts: 3,
  done: 3,
  total: 12,
  step: "Trang 3",
  log: [{ at: "2026-11-01T03:15:42Z", level: "INFO", message: "Trang 3: bản scan, chờ Gemini đọc" }],
  error_code: null,
  error: null,
  run_after: "2026-11-01T03:15:00Z",
  created_at: "2026-11-01T03:15:00Z",
  started_at: "2026-11-01T03:15:05Z",
  finished_at: null,
};

const DRAFT = [
  "# Quy chế 1019",
  "",
  "<!-- page: 1 -->",
  "",
  "## Chương I",
  "",
  "### Điều 1. Phạm vi",
  "",
  "<!-- page: 2 | needs_vlm -->",
  "",
  "<!-- page: 3 -->",
  "",
  "| A | B |",
  "",
].join("\n");

describe("document pipeline mapping", () => {
  it("picks one stage from the three status groups", () => {
    assert.equal(pipelineStage(STATE), "uploaded");
    assert.equal(pipelineStage({ ...STATE, extractionStatus: "needs_vlm" }), "needs_vlm");
    assert.equal(
      pipelineStage({ ...STATE, extractionStatus: "extracted", reviewStatus: "needs_extraction_review" }),
      "needs_extraction_review"
    );
    assert.equal(
      pipelineStage({ ...STATE, extractionStatus: "extracted", reviewStatus: "curation_approved", indexStatus: "indexed" }),
      "indexed"
    );
  });

  it("offers extraction for PDF, DOCX and images only, never twice at once", () => {
    assert.ok(canStartExtraction("pdf", STATE));
    assert.ok(canStartExtraction("png", { ...STATE, extractionStatus: "extraction_failed" }));
    assert.ok(!canStartExtraction("xlsx", STATE));
    assert.ok(!canStartExtraction("pdf", { ...STATE, extractionStatus: "extracting" }));
    assert.ok(!canStartExtraction("pdf", undefined));
    assert.equal(extractActionLabel(STATE), "Trích xuất");
    assert.equal(extractActionLabel({ ...STATE, currentVersionId: "v1" }), "Trích xuất lại");
  });

  it("maps documents with their pipeline state", () => {
    const api = {
      id: "6f1c1b7e-8b1a-4b43-9e8b-3f7a0f0c2d11",
      title: "QĐ 543",
      description: "",
      keywords: [],
      category: { id: "c", name: "Quy chế" },
      file_name: "543.pdf",
      file_type: "pdf",
      mime_type: "application/pdf",
      size_bytes: 1024,
      processing_status: "processing",
      processing_error: null,
      extraction_status: "needs_vlm",
      review_status: "not_reviewed",
      index_status: "not_indexed",
      page_count: 10,
      current_version_id: "v1",
      uploaded_by: null,
      created_at: "2026-10-30T02:00:00Z",
      updated_at: "2026-10-30T02:00:00Z",
    } satisfies ApiKnowledgeDocument;
    const doc = toKnowledgeDocument(api);
    assert.deepEqual(doc.pipeline, {
      extractionStatus: "needs_vlm",
      reviewStatus: "not_reviewed",
      indexStatus: "not_indexed",
      pageCount: 10,
      currentVersionId: "v1",
    });
  });

  it("maps a job with its progress and Vietnam-time log", () => {
    const job = toPipelineJob(JOB, new Date("2026-11-01T03:16:00Z"));
    assert.equal(job.percent, 25);
    assert.equal(job.log[0].time, "10:15");
    assert.equal(job.retryAt, null);
    assert.equal(toPipelineJob({ ...JOB, status: "succeeded" }).percent, 100);
    const retrying = toPipelineJob(
      { ...JOB, status: "queued", run_after: "2026-11-01T03:20:00Z" },
      new Date("2026-11-01T03:16:00Z")
    );
    assert.equal(retrying.retryAt, "10:20");
  });

  it("splits the draft by page markers and joins it to the pages", () => {
    const pages = splitMarkdownPages(DRAFT);
    assert.deepEqual([...pages.keys()], [1, 2, 3]);
    assert.equal(pages.get(1), "## Chương I\n\n### Điều 1. Phạm vi");
    assert.equal(pages.get(2), "");

    const api: ApiExtraction = {
      version: {
        id: "v1",
        version_no: 1,
        extraction_status: "needs_vlm",
        review_status: "not_reviewed",
        index_status: "not_indexed",
        page_count: 3,
        warnings: [{ code: "unreadable_text_layer", pages: [2], count: 1 }],
        mode: "by_page",
        vlm_pages: [2],
        created_by: { id: "u", full_name: "Quản trị viên" },
        created_at: "2026-11-01T03:15:00Z",
        updated_at: "2026-11-01T03:15:00Z",
      },
      pages: [
        { page_no: 1, kind: "text", method: "pymupdf", model: null, char_count: 30, status: "extracted", warnings: [] },
        { page_no: 2, kind: "scan", method: "none", model: null, char_count: 0, status: "needs_vlm", warnings: ["unreadable_text_layer", "needs_vlm"] },
      ],
      markdown: DRAFT,
    };
    const extraction = toPipelineExtraction(api);
    assert.equal(extraction.pages[0].markdown, "## Chương I\n\n### Điều 1. Phạm vi");
    assert.equal(extraction.version.warnings[0].label, "Lớp chữ bị lỗi mã hóa");
    assert.equal(extraction.version.createdBy, "Quản trị viên");
    assert.equal(extraction.version.mode, "by_page");
    assert.deepEqual(extraction.version.vlmPages, [2]);

    // Page 2 waits for Gemini; a failed page can be sent again too, until the review is done.
    assert.deepEqual(pagesForGemini(extraction), [2]);
    const failed = { ...extraction, pages: [{ ...extraction.pages[1], status: "failed" as const }] };
    assert.deepEqual(pagesForGemini(failed), [2]);
    const approved = { ...failed, version: { ...failed.version, reviewStatus: "extraction_approved" as const } };
    assert.deepEqual(pagesForGemini(approved), []);
    assert.deepEqual(pagesForGemini(null), []);
  });

  it("shows imported EPU pages: joined page parts, confidence, raw text, provenance", () => {
    const markdown = "# QĐ\n<!-- page: 1 -->\nĐiều 1\n<!-- page: 2 -->\nĐiều 2\n<!-- page: 1 -->\ntiếp Điều 1";
    assert.equal(splitMarkdownPages(markdown).get(1), "Điều 1\n\ntiếp Điều 1");
    const version = {
      id: "v1",
      version_no: 1,
      extraction_status: "extracted" as const,
      review_status: "curation_approved" as const,
      index_status: "indexed" as const,
      page_count: 2,
      warnings: [],
      mode: null,
      vlm_pages: [],
      provenance: {
        source: "epu_corpus",
        extraction: "ocr",
        ocr_conf: 94,
        structure_kind: "by_article",
        chunk_count: 45,
        posted_on: "2026-05-20",
        source_url: "https://sv.epu.edu.vn/x",
        original_file_url: null,
        pages: { total: 2, by_method: { tesseract: 1, transcribed: 1, bogus: 3 }, kept: 2, corrected: 1, words_corrected: 7, lines_dropped: 2 },
      },
      created_by: null,
      created_at: "2026-12-26T03:15:00Z",
      updated_at: "2026-12-26T03:15:00Z",
    };
    const extraction = toPipelineExtraction({
      version,
      pages: [
        { page_no: 1, kind: "scan", method: "tesseract", model: null, char_count: 20, status: "extracted", warnings: ["ocr_corrected"], confidence: 91, original_text: "Điêu 1" },
        { page_no: 2, kind: "scan", method: "transcribed", model: null, char_count: 6, status: "extracted", warnings: ["transcribed_from_image"] },
      ],
      markdown,
    });
    assert.equal(extraction.pages[0].confidence, 91);
    assert.equal(extraction.pages[0].originalText, "Điêu 1");
    assert.equal(extraction.pages[1].originalText, null);
    const provenance = extraction.version.provenance;
    assert.ok(provenance);
    assert.equal(provenance.extraction, "ocr");
    assert.equal(provenance.postedOn, "20/05/2026");
    assert.deepEqual(provenance.pages.byMethod, { tesseract: 1, transcribed: 1 });
    assert.equal(provenance.pages.wordsCorrected, 7);

    // A document read in one go has no page markers: its single page gets the whole text.
    const image = toPipelineExtraction({
      version: { ...version, provenance: {} },
      pages: [{ page_no: 1, kind: "image", method: "transcribed", model: null, char_count: 9, status: "extracted", warnings: [] }],
      markdown: "Bước 1: …",
    });
    assert.equal(image.pages[0].markdown, "Bước 1: …");
    assert.equal(image.version.provenance, null);
  });

  it("draws the lifecycle: upload, extraction, review, curation, index", () => {
    const steps = lifecycleFromPipeline({ ...STATE, extractionStatus: "needs_vlm" }, "30/10/2026 09:00");
    assert.deepEqual(
      steps.map((step) => [step.label, step.state]),
      [
        ["Đã tải lên", "done"],
        ["Trích xuất", "current"],
        ["Duyệt trích xuất", "upcoming"],
        ["Sàng lọc", "upcoming"],
        ["Đã index", "upcoming"],
      ]
    );
    const extracted = lifecycleFromPipeline(
      { ...STATE, extractionStatus: "extracted", reviewStatus: "needs_extraction_review", pageCount: 23 },
      "30/10/2026 09:00"
    );
    assert.equal(extracted[1].detail, "23 trang");
    assert.equal(extracted[2].state, "current");
  });
});

describe("ingestion service", () => {
  it("keeps the extra fields of an API error", async () => {
    const response = new Response(
      JSON.stringify({ detail: { code: "confirmation_required", message: "Cần xác nhận.", page_count: 43, max_pages: 30 } }),
      { status: 409 }
    );
    const error = await readError(response);
    assert.deepEqual(confirmationNeeded(error), { pageCount: 43, maxPages: 30 });
    assert.equal(confirmationNeeded(new ApiError(409, "extraction_in_progress", "x")), null);
  });

  it("sends confirm_large and treats no_extraction as no draft", async () => {
    const calls: { path: string; body?: string }[] = [];
    const service = createIngestionService(async (path, init) => {
      calls.push({ path, body: init?.body as string | undefined });
      if (path.endsWith("/extraction")) {
        return new Response(JSON.stringify({ detail: { code: "no_extraction", message: "Chưa có." } }), { status: 404 });
      }
      return new Response(JSON.stringify({ detail: { code: "forbidden", message: "Không có quyền." } }), { status: 403 });
    });
    assert.equal(await service.extraction("doc-1"), null);
    await assert.rejects(
      service.extract("doc-1", { mode: "by_page", vlmPages: [3, 4], confirmLarge: true }),
      { code: "forbidden" }
    );
    assert.equal(calls[1].path, "/api/v1/knowledge-documents/doc-1/extract");
    assert.deepEqual(JSON.parse(calls[1].body ?? ""), { mode: "by_page", vlm_pages: [3, 4], confirm_large: true });
    // Pages are only sent with the "by page" mode.
    await assert.rejects(service.extract("doc-1", { mode: "auto", vlmPages: [3] }));
    assert.deepEqual(JSON.parse(calls[2].body ?? ""), { mode: "auto", vlm_pages: [], confirm_large: false });
    await assert.rejects(service.sendToGemini("doc-1"), { code: "forbidden" });
    assert.equal(calls[3].path, "/api/v1/knowledge-documents/doc-1/vlm");
  });
});

describe("queue filter", () => {
  it("shows one kind of job, with re-indexing under Index", () => {
    const jobs = [{ stage: "extract" }, { stage: "vlm" }, { stage: "index" }, { stage: "reindex" }] as const;
    assert.equal(jobsMatching([...jobs], "all").length, 4);
    assert.deepEqual(jobsMatching([...jobs], "vlm"), [{ stage: "vlm" }]);
    assert.deepEqual(jobsMatching([...jobs], "index"), [{ stage: "index" }, { stage: "reindex" }]);
  });
});

describe("extraction choice", () => {
  it("reads and writes page lists", () => {
    assert.deepEqual(parsePageRanges("3-5, 12; 4", 20), { pages: [3, 4, 5, 12] });
    assert.deepEqual(parsePageRanges("3 – 5 7", 20), { pages: [3, 4, 5, 7] });
    assert.ok("error" in parsePageRanges("", 20));
    assert.ok("error" in parsePageRanges("5-3", 20));
    assert.ok("error" in parsePageRanges("abc", 20));
    assert.deepEqual(parsePageRanges("19-21", 20), { error: "Tài liệu chỉ có 20 trang." });
    assert.equal(formatPageRanges([12, 3, 4, 5, 7, 4]), "3–5, 7, 12");
    assert.equal(formatPageRanges([]), "");
  });

  it("groups the pre-check pages by category", () => {
    const preview = toExtractionPreview({
      page_count: 4,
      max_pages: 30,
      needs_confirmation: false,
      counts: { text: 2, scan: 1, empty: 1 },
      pages: [
        { page_no: 1, category: "text" },
        { page_no: 2, category: "scan" },
        { page_no: 3, category: "text" },
        { page_no: 4, category: "empty" },
      ],
      allowed_modes: ["auto", "parser_only", "by_page"],
      suggested_mode: "auto",
      suggested_vlm_pages: [2],
    });
    assert.deepEqual(preview.pagesByCategory, { text: [1, 3], scan: [2], empty: [4] });
    assert.equal(preview.suggestedMode, "auto");
    assert.deepEqual(preview.suggestedVlmPages, [2]);
  });

  it("knows when nothing can be read without Gemini", () => {
    assert.equal(needsGemini({ pagesByCategory: { scan: [1, 2], empty: [3] } }), true);
    assert.equal(needsGemini({ pagesByCategory: { unreadable: [1] } }), true);
    assert.equal(needsGemini({ pagesByCategory: { scan: [1], text: [2] } }), false);
    assert.equal(needsGemini({ pagesByCategory: { document: [1] } }), false);
    assert.equal(needsGemini({ pagesByCategory: { empty: [1] } }), false);
  });
});
