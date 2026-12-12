import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildFlowChart, parseTurnFlow, parseTurnTrace } from "../src/lib/chatFlowGraph.ts";

const trace = (record: Record<string, unknown>, citations = 0) => {
  const parsed = parseTurnTrace(record, citations);
  assert.ok(parsed);
  return parsed;
};

describe("chat flowchart", () => {
  it("keeps only known steps and statuses", () => {
    const flow = parseTurnFlow([
      { step: "guardrail", status: "pass" },
      { step: "made_up", status: "pass" },
      { step: "router", status: "teleported" },
      "nope",
      { step: "faq_exact", status: "miss", detail: 42 },
    ]);
    assert.deepEqual(flow, [
      { step: "guardrail", status: "pass", detail: undefined },
      { step: "faq_exact", status: "miss", detail: undefined },
    ]);
  });

  it("has no trace when the API reported no flow", () => {
    assert.equal(parseTurnTrace({ answer: "x", flow: [] }, 0), undefined);
    assert.equal(parseTurnTrace({ answer: "x" }, 0), undefined);
  });

  it("lights the agent lane with one iteration per tool call", () => {
    const chart = buildFlowChart(
      trace(
        {
          source: "agent",
          route_decision: "multi_step_retrieval",
          latency_ms: 12700,
          tool_calls: [
            { name: "search_documents", arguments: '{"query": "học bổng", "top_k": 5}', result_summary: "5 đoạn" },
            { name: "get_document_section", arguments: { section_id: "s1" } },
          ],
          flow: [
            { step: "guardrail", status: "pass" },
            { step: "faq_exact", status: "miss" },
            { step: "router", status: "pass", detail: "multi_step_retrieval · 82%" },
            { step: "agent", status: "hit", detail: "2 lần gọi công cụ" },
          ],
        },
        3
      )
    );
    assert.equal(chart.router.detail, "Câu nhiều bước · 82%");
    assert.equal(chart.condense.state, "off");
    assert.equal(chart.condense.detail, "Câu đầu tiên: bỏ qua");
    assert.equal(chart.agentLane, true);
    assert.equal(chart.ragLane, false);
    assert.equal(chart.agent.state, "on");
    assert.deepEqual(
      chart.agent.iterations.map((i) => [i.name, i.args]),
      [
        ["search_documents", 'query="học bổng", top_k=5'],
        ["get_document_section", 'section_id="s1"'],
      ]
    );
    assert.equal(chart.evidence.state, "on");
    assert.deepEqual(chart.answered, { state: "answer", detail: "3 nguồn trích dẫn" });
    assert.equal(chart.notAnswered.state, "off");
    assert.equal(chart.latencyMs, 12700);
  });

  it("shows an agent error handed to the RAG lane", () => {
    const chart = buildFlowChart(
      trace(
        {
          source: "rag",
          flow: [
            { step: "guardrail", status: "pass" },
            { step: "faq_exact", status: "miss" },
            { step: "router", status: "pass", detail: "multi_step_retrieval · 80%" },
            { step: "agent", status: "fail" },
            { step: "retrieve", status: "hit", detail: "5 đoạn tài liệu · answered" },
          ],
        },
        2
      )
    );
    assert.equal(chart.agent.state, "fail");
    assert.equal(chart.agentToRag, true);
    assert.equal(chart.ragLane, true);
    assert.equal(chart.retrieve.state, "on");
    assert.equal(chart.answered.state, "answer");
  });

  it("shows the safety net: RAG found nothing and the agent answered", () => {
    const chart = buildFlowChart(
      trace(
        {
          source: "agent",
          tool_calls: [{ name: "search_documents", arguments: { query: "buộc thôi học" } }],
          flow: [
            { step: "guardrail", status: "pass" },
            { step: "faq_exact", status: "miss" },
            { step: "router", status: "pass", detail: "simple_retrieval · 82%" },
            { step: "faq_semantic", status: "miss", detail: "0 FAQ gần nghĩa" },
            { step: "retrieve", status: "handover", detail: "0 đoạn tài liệu · no_sources" },
            { step: "agent_escalation", status: "hit", detail: "RAG không đủ căn cứ · 1 lần gọi công cụ" },
          ],
        },
        1
      )
    );
    assert.equal(chart.ragToAgent, true);
    assert.equal(chart.agentToRag, false);
    assert.equal(chart.ragLane, true);
    assert.equal(chart.agentLane, true);
    assert.equal(chart.agent.state, "on");
    assert.equal(chart.agent.iterations.length, 1);
    assert.equal(chart.evidence.detail, "Đủ");
    assert.equal(chart.answered.state, "answer");
  });

  it("shows the intent check that refused a grey-zone question", () => {
    const chart = buildFlowChart(
      trace({
        source: "out_of_scope",
        flow: [
          { step: "guardrail", status: "pass" },
          { step: "faq_exact", status: "miss" },
          { step: "router", status: "pass", detail: "out_of_scope · 80%" },
          { step: "intent_check", status: "pass", detail: "he_thong.ngoai_pham_vi → refuse" },
          { step: "out_of_scope", status: "hit" },
        ],
      })
    );
    assert.match(chart.router.detail ?? "", /kiểm tra ý định: he_thong\.ngoai_pham_vi → refuse/);
    assert.equal(chart.outOfScope.state, "stop");
  });

  it("keeps the router's own decision and ends a fail-open miss as a clarify at the bottom", () => {
    const chart = buildFlowChart(
      trace({
        source: "clarify",
        route_decision: "uncertain",
        flow: [
          { step: "guardrail", status: "pass" },
          { step: "faq_exact", status: "miss" },
          { step: "router", status: "pass", detail: "uncertain · 57%" },
          { step: "fail_open", status: "pass" },
          { step: "faq_semantic", status: "miss" },
          { step: "retrieve", status: "handover", detail: "0 đoạn tài liệu · no_sources" },
          { step: "clarify", status: "hit" },
        ],
      })
    );
    assert.equal(chart.router.detail, "Chưa rõ · 57% · chưa rõ nhưng vẫn tra cứu");
    assert.equal(chart.clarifyShort.state, "off");
    assert.deepEqual(chart.notAnswered, { state: "stop", detail: "Hỏi lại: câu chưa rõ" });
  });

  it("stops at the exact FAQ exit before the router", () => {
    const chart = buildFlowChart(
      trace({ source: "faq", flow: [{ step: "guardrail", status: "pass" }, { step: "faq_exact", status: "hit" }] }, 1)
    );
    assert.equal(chart.faqExactHit.state, "answer");
    assert.equal(chart.greeting.state, "off");
    assert.equal(chart.router.state, "off");
    assert.equal(chart.ragLane || chart.agentLane, false);
    assert.equal(chart.answered.state, "off");
  });

  it("shows the intent frame on the understanding box", () => {
    const chart = buildFlowChart(
      trace({
        source: "rag",
        flow: [
          { step: "guardrail", status: "pass" },
          { step: "faq_exact", status: "miss" },
          { step: "understand", status: "pass", detail: "diem.canh_bao_thoi_hoc · personal_case → ask_slots(gpa)" },
          { step: "router", status: "pass", detail: "simple_retrieval · 90%" },
          { step: "retrieve", status: "hit", detail: "4 đoạn tài liệu · answered" },
        ],
        intent_frame: {
          intent: "diem.canh_bao_thoi_hoc",
          kind: "personal_case",
          slots: { so_hoc_phan_no: 3, khoa: "K17", bad: { x: 1 } },
          missing_slots: ["gpa"],
          search_queries: ["điều kiện buộc thôi học"],
          action: "ask_slots",
          action_reason: "Thiếu thông tin để xét trường hợp riêng",
          source: "llm",
        },
      })
    );
    assert.equal(chart.understand.state, "on");
    assert.equal(chart.greeting.state, "on");
    assert.equal(
      chart.understand.detail,
      "diem.canh_bao_thoi_hoc · trường hợp cá nhân · so_hoc_phan_no=3, khoa=K17 · " +
        "Sẽ xử lý: Thiếu thông tin để xét trường hợp riêng · Còn thiếu: gpa · " +
        "Truy vấn: điều kiện buộc thôi học"
    );
  });

  it("stops a blocked prompt at the guardrail", () => {
    const chart = buildFlowChart(
      trace({ source: "unavailable", flow: [{ step: "guardrail", status: "blocked", detail: "ignore previous" }] })
    );
    assert.equal(chart.blocked.state, "stop");
    assert.equal(chart.faqExact.state, "off");
  });
});
