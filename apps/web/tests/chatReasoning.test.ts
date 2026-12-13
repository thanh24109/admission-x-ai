import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  describeReasoning,
  formatThinkingTime,
  resolveReasoningTrace,
} from "../src/lib/chatReasoning.ts";

describe("Chat Reasoning Trace Resolver", () => {
  it("resolves multi-step reasoning trace with real tool calls", () => {
    const trace = resolveReasoningTrace({
      routeDecision: "multi_step_retrieval",
      confidence: 0.88,
      source: "agent",
      citations: [
        { id: "c1", title: "Quy định về học bổng", source: "EPU" },
      ],
      toolCalls: [
        {
          name: "search_documents",
          arguments: { query: "học bổng khuyến khích học tập điều kiện", top_k: 5 },
          result_summary: "Tìm thấy 5 đoạn trích liên quan",
        },
        {
          name: "get_document_section",
          arguments: { document_id: "doc-1", section_id: "sec-1" },
          result_summary: "Điều 4. Điều kiện xét học bổng: Điểm rèn luyện từ loại Khá trở lên",
        },
      ],
      latencyMs: 1800,
    });

    assert.equal(trace.routeDecision, "multi_step_retrieval");
    assert.equal(trace.routeConfidence, 0.88);
    assert.equal(trace.latencyMs, 1800);
    // 1 (route) + 2 (tools) + 1 (logic) + 1 (verify) = 5 steps
    assert.equal(trace.steps.length, 5);
    assert.equal(trace.steps[0].id, "step-1-route");
    assert.match(trace.steps[0].label, /PhoBERT/);
    assert.match(trace.steps[1].label, /search_documents/);
    assert.match(trace.steps[2].label, /get_document_section/);
    assert.equal(trace.steps[3].id, "step-reasoning-logic");
    assert.equal(trace.steps[4].id, "step-verify");
  });

  it("resolves FAQ reasoning trace when source is faq", () => {
    const trace = resolveReasoningTrace({
      source: "faq",
      answer: "Câu trả lời mẫu FAQ",
    });

    assert.equal(trace.routeDecision, "faq");
    assert.equal(trace.steps.length, 2);
    assert.match(trace.steps[0].label, /FAQ Router/);
    assert.match(trace.steps[1].label, /Truy xuất câu trả lời/);
  });

  it("handles handover safely", () => {
    const trace = resolveReasoningTrace({
      handover: true,
      source: "handover",
    });

    assert.equal(trace.steps.some((s) => s.id === "step-verify-handover"), true);
  });

  it("resolves greeting reasoning trace cleanly without vector search", () => {
    const trace = resolveReasoningTrace({
      routeDecision: "greeting",
      routeConfidence: 1.0,
      routeReason: "Chào hỏi và giới thiệu trợ lý học vụ Ebot EPU",
      source: "faq",
    });

    assert.equal(trace.routeDecision, "greeting");
    assert.equal(trace.steps.length, 2);
    assert.match(trace.steps[0].label, /Nhận diện ý định hội thoại/);
    assert.match(trace.steps[1].label, /Trình bày năng lực tư vấn quy chế EPU/);
    // Ensure no fake Pgvector or Citation Verifier is present
    assert.equal(trace.steps.some((s) => s.label.includes("Pgvector")), false);
    assert.equal(trace.steps.some((s) => s.label.includes("Kiểm chứng trích dẫn")), false);
  });

  it("resolves uncertain clarification trace cleanly without fake steps", () => {
    const trace = resolveReasoningTrace({
      routeDecision: "uncertain",
      routeConfidence: 0.48,
      routeReason: "PhoBERT: độ tự tin 0.48 < ngưỡng 0.65 (dự đoán ban đầu: multi_step_retrieval)",
      source: "clarify",
    });

    assert.equal(trace.routeDecision, "uncertain");
    assert.equal(trace.steps.length, 2);
    assert.match(trace.steps[0].label, /Phân tích câu hỏi & Đánh giá độ rõ ràng/);
    assert.match(trace.steps[1].label, /Hướng dẫn làm rõ thông tin học vụ/);
    assert.equal(trace.steps.some((s) => s.label.includes("Pgvector")), false);
  });

  it("formats thinking time the Vietnamese way", () => {
    assert.equal(formatThinkingTime(640), "0,6 giây");
    assert.equal(formatThinkingTime(1834), "1,8 giây");
    assert.equal(formatThinkingTime(12_400), "12 giây");
    assert.equal(formatThinkingTime(75_000), "1 phút 15 giây");
    assert.equal(formatThinkingTime(undefined), null);
    assert.equal(formatThinkingTime(0), null);
  });

  it("describes an agent turn in plain words without engineering names", () => {
    const citations = [{ id: "c1", title: "Quy định về học bổng", source: "EPU" }];
    const trace = resolveReasoningTrace({
      routeDecision: "multi_step_retrieval",
      source: "agent",
      citations,
      toolCalls: [
        { name: "search_documents", arguments: { query: "điều kiện học bổng", top_k: 5 } },
        { name: "get_document_section", arguments: '{"section_id": "s1"}' },
      ],
      latencyMs: 1800,
    });
    const summary = describeReasoning(trace, { citations });
    assert.ok(summary);
    assert.equal(summary.headline, "Đã suy nghĩ trong 1,8 giây");
    const texts = summary.steps.map((s) => s.text);
    assert.deepEqual(texts, [
      "Câu hỏi cần đối chiếu nhiều điều kiện",
      "Tìm trong văn bản học vụ",
      "Đọc kỹ toàn văn điều khoản liên quan",
      "Đối chiếu các điều kiện trong quy định",
      "Soạn câu trả lời dựa trên nguồn đã tìm",
    ]);
    assert.deepEqual(summary.steps[1].chips, ["điều kiện học bổng"]);
    assert.deepEqual(summary.steps[4].chips, ["Quy định về học bổng"]);
    const all = JSON.stringify(summary);
    for (const jargon of ["PhoBERT", "Pgvector", "search_documents", "ms"]) {
      assert.equal(all.includes(jargon), false, jargon);
    }
  });

  it("hides the time when asked and skips greetings", () => {
    const rag = resolveReasoningTrace({ source: "rag", citations: [] });
    assert.equal(describeReasoning(rag, { showTime: false })?.headline, "Đã suy nghĩ");
    const greeting = resolveReasoningTrace({ routeDecision: "greeting" });
    assert.equal(describeReasoning(greeting), null);
  });

  it("ends a handover turn with the missing-evidence step", () => {
    const trace = resolveReasoningTrace({ handover: true, source: "handover" });
    const summary = describeReasoning(trace, { handover: true });
    assert.equal(summary?.steps.at(-1)?.id, "conclude");
    assert.match(summary?.steps.at(-1)?.text ?? "", /Chưa đủ căn cứ/);
  });
});
