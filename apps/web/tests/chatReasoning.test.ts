import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { resolveReasoningTrace } from "../src/lib/chatReasoning.ts";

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
});
