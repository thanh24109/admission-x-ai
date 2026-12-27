import assert from "node:assert/strict";
import test from "node:test";

import {
  cohortText,
  contentPages,
  findQuoteRanges,
  pageTexts,
  filterLibrary,
  formatFileSize,
  libraryCategories,
  markdownBlocks,
  toLibraryDetail,
  toLibraryDocument,
} from "../src/lib/library.ts";
import type { ApiLibraryDocument } from "../src/lib/library.ts";

function api(overrides: Partial<ApiLibraryDocument> = {}): ApiLibraryDocument {
  return {
    id: "41db1198-da29-4079-9a25-962067f485d8",
    title: "Quy chế đào tạo trình độ đại học (áp dụng từ khóa D16)",
    description: "1835/QĐ-ĐHĐL · Vẫn áp dụng cho các khóa D16 đến D21",
    category: { id: "c1", name: "Đào tạo - Tốt nghiệp - Chuẩn đầu ra", slug: "dao-tao" },
    file_type: "pdf",
    size_bytes: 2_233_340,
    page_count: 43,
    origin: "epu_corpus",
    doc_type: "regulation",
    issuing_number: "1835/QĐ-ĐHĐL",
    issued_on: "2024-10-22",
    posted_on: null,
    validity: "transitional",
    validity_note: "Vẫn áp dụng cho các khóa D16 đến D21",
    cohort_from: 16,
    cohort_to: 21,
    source_url: "https://sv.epu.edu.vn/bai-viet",
    updated_at: "2026-12-26T09:15:00Z",
    ...overrides,
  };
}

test("maps a library document: labels, dates, size, cohorts, safe links", () => {
  const doc = toLibraryDocument(api());
  assert.equal(doc.summary, "Vẫn áp dụng cho các khóa D16 đến D21"); // issuing number dropped
  assert.equal(doc.fileLabel, "PDF");
  assert.equal(doc.viewable, true);
  assert.equal(doc.sizeText, "2,1 MB");
  assert.equal(doc.docTypeLabel, "Quy chế – Quy định");
  assert.equal(doc.issuedOn, "22/10/2024");
  assert.equal(doc.cohortText, "Khóa D16 – D21");
  assert.equal(doc.sourceUrl, "https://sv.epu.edu.vn/bai-viet");
  assert.equal(doc.sortDate, "2024-10-22");

  const form = toLibraryDocument(
    api({ description: "", validity_note: null, doc_type: "form", file_type: "DOCX", source_url: "javascript:alert(1)", issuing_number: null }),
  );
  assert.equal(form.summary, "Biểu mẫu · Đào tạo - Tốt nghiệp - Chuẩn đầu ra");
  assert.equal(form.viewable, false);
  assert.equal(form.fileLabel, "DOCX");
  assert.equal(form.sourceUrl, null);
  assert.equal(formatFileSize(40_500), "40 KB");
  assert.equal(cohortText(22, null), "Từ khóa D22");
  assert.equal(cohortText(null, 15), "Đến khóa D15");
});

test("filters without accents, by kind and category, and sorts", () => {
  const docs = [
    toLibraryDocument(api()),
    toLibraryDocument(api({ id: "2", title: "Mẫu đơn xin thôi học", issuing_number: null, description: "", doc_type: "form", issued_on: null, posted_on: "2026-09-01", category: { id: "c2", name: "Bảo lưu", slug: "b" } })),
    toLibraryDocument(api({ id: "3", title: "Hướng dẫn nộp học phí online", issuing_number: null, description: "", doc_type: "guide", issued_on: null, posted_on: "2025-09-24", category: { id: "c2", name: "Bảo lưu", slug: "b" } })),
  ];
  const base = { query: "", categoryId: null, docType: null, sort: "newest" as const };
  assert.deepEqual(filterLibrary(docs, base).map((d) => d.id), ["2", "3", docs[0].id]);
  assert.deepEqual(filterLibrary(docs, { ...base, query: "thoi hoc" }).map((d) => d.id), ["2"]);
  assert.deepEqual(filterLibrary(docs, { ...base, query: "1835" }).map((d) => d.id), [docs[0].id]);
  assert.deepEqual(filterLibrary(docs, { ...base, docType: "guide" }).map((d) => d.id), ["3"]);
  assert.deepEqual(filterLibrary(docs, { ...base, categoryId: "c2", sort: "oldest" }).map((d) => d.id), ["3", "2"]);
  assert.deepEqual(libraryCategories(docs).map((c) => [c.name, c.count]), [["Bảo lưu", 2], ["Đào tạo - Tốt nghiệp - Chuẩn đầu ra", 1]]);
});

test("turns Markdown into blocks and pages", () => {
  const blocks = markdownBlocks(
    "## Điều 1. **Phạm vi**\nDòng một\ndòng hai\n\n- ý a\n- ý b\n\n| Cột | Giá |\n|---|---|\n| A | 1 |\n",
  );
  assert.deepEqual(blocks, [
    { kind: "heading", level: 2, text: "Điều 1. Phạm vi" },
    { kind: "paragraph", text: "Dòng một dòng hai" },
    { kind: "list", ordered: false, items: ["ý a", "ý b"] },
    { kind: "table", header: ["Cột", "Giá"], rows: [["A", "1"]] },
  ]);

  // Repeated markers of one page are joined; the title heading is dropped.
  const pages = contentPages("# Tên\n<!-- page: 2 -->\nB\n<!-- page: 1 -->\nA\n<!-- page: 2 -->\nC", "Tên");
  assert.deepEqual(pages.map((p) => [p.page, p.blocks.length]), [[1, 1], [2, 2]]);

  const single = contentPages("# Mẫu đơn\nKính gửi: Phòng Đào tạo");
  assert.deepEqual(single, [{ page: null, blocks: [{ kind: "paragraph", text: "Kính gửi: Phòng Đào tạo" }] }]);
  assert.deepEqual(contentPages(null), []);
});

test("maps a detail with outline and related documents", () => {
  const detail = toLibraryDetail({
    ...api(),
    outline: [
      { title: "Chương I", level: 1, page: 2 },
      { title: " ", level: 2, page: 3 },
      { title: "Điều 1", level: 9, page: 0 },
    ],
    content: null,
    related: [api({ id: "r1" })],
  });
  assert.deepEqual(detail.outline, [
    { title: "Chương I", level: 1, page: 2 },
    { title: "Điều 1", level: 4, page: null },
  ]);
  assert.equal(detail.related[0].id, "r1");
  assert.deepEqual(detail.pages, []);
});

test("finds quotes in page text across line breaks, emphasis and case", () => {
  const text = "- Bước 1 - Đăng nhập thư điện tử:\nđăng nhập hòm thư\ndo Trường cấp.\n- Bước 4: nhận kết quả trong 3-5 ngày.";
  const ranges = findQuoteRanges(text, "**Đăng nhập** thư điện tử: đăng nhập hòm thư do Trường cấp");
  assert.equal(ranges.length, 1);
  assert.equal(text.slice(...ranges[0]), "Đăng nhập thư điện tử:\nđăng nhập hòm thư\ndo Trường cấp");
  // Pieces joined by " … " are found in order; unknown or tiny pieces are skipped.
  const pieces = findQuoteRanges(text, "Bước 1 … không có … ab … nhận kết quả trong 3-5 ngày");
  assert.deepEqual(pieces.map((r) => text.slice(...r)), ["Bước 1", "nhận kết quả trong 3-5 ngày"]);
  assert.deepEqual(findQuoteRanges(text, undefined), []);
});

test("splits text per page without markers, headings or emphasis", () => {
  const texts = pageTexts("# Tên\n<!-- page: 1 -->\n## Điều 1\n**Đậm** chữ\n<!-- page: 2 -->\n| A | B |\n|---|---|\n| 1 | 2 |", "Tên");
  assert.deepEqual(texts, [
    { page: 1, text: "Điều 1\nĐậm chữ" },
    { page: 2, text: "| A | B |\n| 1 | 2 |" },
  ]);
  assert.deepEqual(pageTexts("# Mẫu\nKính gửi"), [{ page: null, text: "Kính gửi" }]);
});
