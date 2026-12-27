import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseChatResponse } from "../src/lib/chatClient.ts";
import { toMessage } from "../src/lib/chatConversations.ts";
import { buildFlowChart, parseTurnTrace } from "../src/lib/chatFlowGraph.ts";
import {
  citationPill,
  cohortLabel,
  documentMeta,
  firstPage,
  pageLabel,
  questionForCohort,
  sectionShort,
  splitLinks,
  supportRequestHref,
} from "../src/lib/chatAnswer.ts";

const DOC = "0b6f5a52-6f0c-4c8c-9a43-0f1c2d3e4f50";

const reply = {
  answer: "- Bị cảnh báo khi điểm dưới 0,80. [1]",
  intent: "academic",
  confidence: 0.9,
  handover: false,
  source: "rag",
  status: "answered",
  points: [{ text: "Bị cảnh báo khi điểm dưới 0,80.", citations: [1, "x", 0] }],
  citations: [
    {
      title: "Quy chế đào tạo trình độ đại học",
      source: "Chương III › Điều 24 · trang 34, 35",
      excerpt: "Sinh viên có điểm trung bình học kỳ dưới 0,80 ở học kỳ đầu.",
      page: "Trang 34–35",
      relevance: 71,
      number: 1,
      quote: "điểm trung bình học kỳ dưới 0,80",
      document_id: DOC.toUpperCase(),
      pages: [34, 35, "36"],
      section_label: "CHƯƠNG III > Điều 24. Xử lý kết quả học tập",
      short_name: "QĐ 1835",
      issuing_number: "1835/QĐ-ĐHĐL",
      issued_on: "2024-10-22",
      validity: "transitional",
      source_url: "https://epu.edu.vn/post/quy-che-dao-tao",
      file_type: "PDF",
      cohort_from: 16,
      cohort_to: 21,
    },
  ],
  documents: [
    { document_id: DOC, title: "Mẫu đơn xin thôi học", doc_type: "form", file_type: "docx", validity: "in_force" },
    { document_id: "../../etc/passwd", title: "Bad" },
    { document_id: DOC, title: "Bad link", source_url: "https://evil.example.com/x" },
  ],
  notices: [
    { kind: "cohort_unknown", text: "Quy chế khác theo khóa.", options: [{ label: "Khóa D15", cohort: 15 }, { label: "" }] },
    { kind: "made_up", text: "x" },
  ],
};

describe("R3 answers at the trust boundary", () => {
  it("keeps the checked fields of citations, points, documents and notices", () => {
    const parsed = parseChatResponse(reply, "Cảnh báo học tập?");
    assert.equal(parsed.status, "answered");
    assert.deepEqual(parsed.points, [{ text: "Bị cảnh báo khi điểm dưới 0,80.", citations: [1] }]);
    const [cite] = parsed.citations;
    assert.equal(cite.documentId, DOC);
    assert.deepEqual(cite.pages, [34, 35]);
    assert.equal(cite.quote, "điểm trung bình học kỳ dưới 0,80");
    assert.equal(cite.postUrl, "https://epu.edu.vn/post/quy-che-dao-tao");
    assert.equal(cite.originalFileType, "pdf");
    assert.equal(cite.validity, "transitional");
    assert.equal(parsed.documents.length, 2);
    assert.equal(parsed.documents[1].postUrl, undefined); // not on the allowlist
    assert.deepEqual(parsed.notices, [
      { kind: "cohort_unknown", text: "Quy chế khác theo khóa.", cohort: undefined, documentId: undefined, options: [{ label: "Khóa D15", cohort: 15 }] },
    ]);
  });

  it("reads the same fields from a saved message and none from an older one", () => {
    const saved = toMessage({
      id: "m1",
      role: "assistant",
      content: reply.answer,
      citations: reply.citations,
      source: "rag",
      handover: false,
      feedback: null,
      created_at: "2026-12-27T03:00:00Z",
      status: "answered",
      points: reply.points,
      documents: [],
      notices: [],
    });
    assert.equal(saved.status, "answered");
    assert.equal(saved.points?.length, 1);
    assert.equal(saved.documents, undefined);
    const older = toMessage({ id: "m0", role: "assistant", content: "x", citations: [], source: "rag", handover: false, feedback: null, created_at: "2026-12-01T03:00:00Z" });
    assert.equal(older.status, undefined);
    assert.equal(older.points, undefined);
  });
});

describe("R3 display helpers", () => {
  const cite = parseChatResponse(reply).citations[0];

  it("labels citations by number and article", () => {
    assert.deepEqual(citationPill(cite), { name: "QĐ 1835", where: "Điều 24" });
    assert.equal(sectionShort("Các bước thực hiện"), "Các bước thực hiện");
    assert.equal(pageLabel(cite), "Trang 34–35");
    assert.equal(firstPage(cite), 34);
    assert.equal(documentMeta("1835/QĐ-ĐHĐL", "2024-10-22"), "1835/QĐ-ĐHĐL · ban hành 22/10/2024");
    assert.equal(cohortLabel(16, 21), "Khóa D16–D21");
    assert.equal(cohortLabel(0, 15), "Khóa D15 trở về trước");
    assert.equal(cohortLabel(22, 99), "Từ khóa D22");
  });

  it("asks again for a cohort and prefills a support request", () => {
    assert.equal(questionForCohort("Bị cảnh báo khi nào?", 15), "Bị cảnh báo khi nào? (khóa D15)");
    assert.equal(questionForCohort("Bị cảnh báo khi nào? (khóa D15)", 22), "Bị cảnh báo khi nào? (khóa D22)");
    const href = supportRequestHref("Học phí ngành điện?", "c1");
    assert.ok(href.startsWith("/candidate/support/new?"));
    const params = new URLSearchParams(href.split("?")[1]);
    assert.equal(params.get("body"), "Học phí ngành điện?");
    assert.equal(params.get("conversation"), "c1");
  });

  it("links only well-formed https addresses", () => {
    assert.deepEqual(splitLinks("Vào https://sv.epu.edu.vn. Xong"), [
      { text: "Vào " },
      { text: "https://sv.epu.edu.vn", href: "https://sv.epu.edu.vn" },
      { text: ". Xong" },
    ]);
    assert.deepEqual(splitLinks("http://x.vn"), [{ text: "http://x.vn" }]);
  });

  it("shows the quote check and document requests on the flow graph", () => {
    const answered = parseTurnTrace(
      { flow: [{ step: "retrieve", status: "hit" }, { step: "verify", status: "pass", detail: "giữ 2/2 ý" }], source: "rag" },
      2
    );
    assert.ok(answered);
    assert.match(buildFlowChart(answered).evidence.detail ?? "", /Kiểm tra trích dẫn: giữ 2\/2 ý/);
    const documents = parseTurnTrace({ flow: [{ step: "document_request", status: "hit", detail: "3 tài liệu" }], source: "documents" }, 0);
    assert.ok(documents);
    assert.equal(buildFlowChart(documents).answered.state, "answer");
  });
});
