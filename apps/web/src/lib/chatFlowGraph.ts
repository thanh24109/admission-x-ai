/**
 * The admin chat's flow graph: which steps of the question pipeline one answer really went
 * through. Built only from what POST /chat reported (`flow`, `route_*`, `tool_calls`); nothing is
 * guessed or timed on the client. Pure, so `tests/chatFlowGraph.test.ts` can run it under Node.
 */

import type { TurnFlowStep, TurnIntentFrame, TurnToolCall, TurnTrace } from "../types/chat.ts";

const KNOWN_STEPS = new Set([
  "guardrail",
  "faq_exact",
  "greeting",
  "understand",
  "condense",
  "faq_exact_rewritten",
  "router",
  "intent_check",
  "scope_guard",
  "out_of_scope",
  "clarify",
  "fail_open",
  "agent",
  "agent_escalation",
  "embed",
  "faq_semantic",
  "document_request",
  "retrieve",
  "verify",
]);

const KNOWN_STATUSES = new Set(["pass", "hit", "miss", "skip", "fail", "blocked", "handover", "override"]);

const MAX_DETAIL = 300;

const text = (value: unknown, max = MAX_DETAIL): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;

/** Keeps only well-formed steps with known names and statuses. */
export function parseTurnFlow(raw: unknown): TurnFlowStep[] {
  if (!Array.isArray(raw)) return [];
  const steps: TurnFlowStep[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (typeof record.step !== "string" || !KNOWN_STEPS.has(record.step)) continue;
    if (typeof record.status !== "string" || !KNOWN_STATUSES.has(record.status)) continue;
    steps.push({ step: record.step, status: record.status, detail: text(record.detail) });
  }
  return steps;
}

function parseToolCalls(raw: unknown): TurnToolCall[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item) => ({
      name: text(item.name, 60) ?? "unknown_tool",
      arguments:
        typeof item.arguments === "string" || (typeof item.arguments === "object" && item.arguments !== null)
          ? (item.arguments as Record<string, unknown> | string)
          : undefined,
      resultSummary: text(item.result_summary),
    }));
}

const stringList = (value: unknown, max = 5): string[] =>
  Array.isArray(value)
    ? value.map((item) => text(item, 200)).filter((item): item is string => Boolean(item)).slice(0, max)
    : [];

/** The intent frame of a turn (`intent_frame`, INTENT_MODE=shadow), or undefined. */
export function parseIntentFrame(raw: unknown): TurnIntentFrame | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const record = raw as Record<string, unknown>;
  const intent = text(record.intent, 80);
  const kind = text(record.kind, 40);
  if (!intent || !kind) return undefined;
  const slots: Record<string, string> = {};
  if (record.slots && typeof record.slots === "object") {
    for (const [name, value] of Object.entries(record.slots as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number") slots[name] = String(value).slice(0, 80);
    }
  }
  return {
    intent,
    kind,
    slots,
    missingSlots: stringList(record.missing_slots),
    searchQueries: stringList(record.search_queries, 3),
    action: text(record.action, 40),
    actionReason: text(record.action_reason),
    source: text(record.source, 20),
  };
}

/** The trace of a POST /chat response, or undefined when the API reported no flow. */
export function parseTurnTrace(record: Record<string, unknown>, citationCount: number): TurnTrace | undefined {
  const flow = parseTurnFlow(record.flow);
  if (flow.length === 0) return undefined;
  return {
    flow,
    routeDecision: text(record.route_decision, 60),
    routeConfidence: typeof record.route_confidence === "number" ? record.route_confidence : undefined,
    routeReason: text(record.route_reason),
    latencyMs: typeof record.latency_ms === "number" && record.latency_ms > 0 ? record.latency_ms : undefined,
    toolCalls: parseToolCalls(record.tool_calls),
    source: text(record.source, 40),
    handover: Boolean(record.handover),
    citationCount,
    intentFrame: parseIntentFrame(record.intent_frame),
  };
}

// --- flowchart model ----------------------------------------------------------------------------

/**
 * on: on this answer's path · answer: the box that produced the answer · stop: ended the turn
 * without an answer from documents · fail: errored, the pipeline fell back · off: not taken.
 */
export type ChartState = "on" | "answer" | "stop" | "fail" | "off";

export interface ChartBox {
  state: ChartState;
  detail?: string;
}

export interface AgentIteration {
  name: string;
  args?: string;
  result?: string;
}

/** Every box of the fixed flowchart, with what this answer did there. */
export interface FlowChart {
  guard: ChartBox;
  blocked: ChartBox;
  faqExact: ChartBox;
  faqExactHit: ChartBox;
  greeting: ChartBox;
  greetingHit: ChartBox;
  /** Intent recognition (shadow): replaces the rewrite box when it ran. */
  understand: ChartBox;
  condense: ChartBox;
  router: ChartBox;
  outOfScope: ChartBox;
  clarifyShort: ChartBox;
  /** Left lane: simple or unclear questions. */
  ragLane: boolean;
  faqSemantic: ChartBox;
  faqSemanticHit: ChartBox;
  retrieve: ChartBox;
  /** Right lane: multi-step questions. */
  agentLane: boolean;
  login: ChartBox;
  agent: ChartBox & { iterations: AgentIteration[] };
  /** Agent lane handed the question to the RAG lane (guest or agent error). */
  agentToRag: boolean;
  /** RAG lane found nothing to answer from and handed the question to the agent (safety net). */
  ragToAgent: boolean;
  evidence: ChartBox;
  answered: ChartBox;
  notAnswered: ChartBox;
  latencyMs?: number;
}

const ROUTE_LABELS: Record<string, string> = {
  simple_retrieval: "Câu đơn giản",
  multi_step_retrieval: "Câu nhiều bước",
  out_of_scope: "Ngoài phạm vi",
  uncertain: "Chưa rõ",
};

const percent = (value?: number) => (value === undefined ? undefined : `${Math.round(value * 100)}%`);

function formatArgs(args: TurnToolCall["arguments"]): string | undefined {
  if (!args) return undefined;
  let value: unknown = args;
  if (typeof args === "string") {
    try {
      value = JSON.parse(args);
    } catch {
      return args.slice(0, 120);
    }
  }
  if (!value || typeof value !== "object") return String(value).slice(0, 120);
  return Object.entries(value as Record<string, unknown>)
    .map(([key, item]) => `${key}=${typeof item === "string" ? `"${item}"` : JSON.stringify(item)}`)
    .join(", ")
    .slice(0, 160);
}

/**
 * The router's own decision ("uncertain · 57%" from the flow), before any fallback changed the
 * route; the final `route_decision` is only used when the step carries no detail.
 */
function routerDetail(step: TurnFlowStep, trace: TurnTrace): string {
  const [label, confidence] = (step.detail ?? "").split(" · ");
  if (label) return [ROUTE_LABELS[label] ?? label, confidence].filter(Boolean).join(" · ");
  const fallback = trace.routeDecision ? (ROUTE_LABELS[trace.routeDecision] ?? trace.routeDecision) : undefined;
  return [fallback, percent(trace.routeConfidence)].filter(Boolean).join(" · ");
}

const KIND_LABELS: Record<string, string> = {
  lookup: "tra quy định",
  procedure: "thủ tục",
  deadline: "thời hạn",
  personal_case: "trường hợp cá nhân",
  exception: "ngoại lệ",
  status: "trạng thái hồ sơ",
};

/** Intent · kind · slots, the action the dispatcher would take, and the search queries. */
function understandDetail(step: TurnFlowStep | undefined, trace: TurnTrace): string | undefined {
  const frame = trace.intentFrame;
  if (!frame) return step?.detail;
  const slots = Object.entries(frame.slots)
    .map(([name, value]) => `${name}=${value}`)
    .join(", ");
  return [
    `${frame.intent} · ${KIND_LABELS[frame.kind] ?? frame.kind}${slots ? ` · ${slots}` : ""}`,
    frame.action ? `Sẽ xử lý: ${frame.actionReason ?? frame.action}` : undefined,
    frame.missingSlots.length ? `Còn thiếu: ${frame.missingSlots.join(", ")}` : undefined,
    frame.searchQueries.length ? `Truy vấn: ${frame.searchQueries.join(" | ")}` : undefined,
    frame.source === "rules" ? "Dự phòng: phân loại bằng từ khóa" : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
}

const OFF: ChartBox = { state: "off" };
const box = (taken: boolean, state: ChartState = "on", detail?: string): ChartBox =>
  taken ? { state, detail } : OFF;

/** Lays the steps one answer really took over the fixed flowchart. */
export function buildFlowChart(trace: TurnTrace): FlowChart {
  const steps = new Map<string, TurnFlowStep>();
  for (const step of trace.flow) steps.set(step.step, step);
  const status = (name: string) => steps.get(name)?.status;
  const has = (name: string) => steps.has(name);

  const routerStep = steps.get("router");
  const reachedRouter = routerStep !== undefined;
  const pastExact = has("greeting") || has("understand") || has("condense") || reachedRouter;
  const exactHit = status("faq_exact") === "hit" || status("faq_exact_rewritten") === "hit";

  // The agent runs either as the router's pick or as the safety net after RAG found nothing.
  const escalated = has("agent_escalation");
  const agentStep = steps.get("agent") ?? steps.get("agent_escalation");
  const agentStatus = agentStep?.status;
  const agentRan = agentStatus === "hit" || agentStatus === "handover" || agentStatus === "fail";
  const retrieveStatus = status("retrieve");
  // A clarify after the documents were searched (fail-open) ends at the bottom, not at the router.
  const clarifyAfterSearch = status("clarify") === "hit" && has("retrieve");
  const evidenceChecked = has("retrieve") || agentStatus === "hit" || agentStatus === "handover";
  // Only a document was asked for: document cards, no search for an answer (R3).
  const documentRequest = status("document_request") === "hit";
  const answered =
    trace.source === "rag" || trace.source === "agent" || trace.source === "documents";
  const sources = trace.citationCount > 0 ? `${trace.citationCount} nguồn trích dẫn` : undefined;
  const verify = steps.get("verify")?.detail;
  const notAnsweredReason =
    trace.source === "personal"
      ? "Dữ liệu cá nhân: chỉ đường tới cổng sinh viên"
      : trace.source === "out_of_scope"
        ? "Ngoài phạm vi học vụ"
        : trace.source === "handover"
          ? "Không tìm thấy: gợi ý tài liệu gần nhất"
          : undefined;

  const routerNotes = [
    routerStep ? routerDetail(routerStep, trace) : undefined,
    has("intent_check") ? `PhoBERT chưa chắc, kiểm tra ý định: ${steps.get("intent_check")?.detail ?? ""}` : undefined,
    status("scope_guard") === "override" ? "lưới an toàn giữ lại câu học vụ" : undefined,
    has("fail_open") ? "chưa rõ nhưng vẫn tra cứu" : undefined,
  ].filter(Boolean);

  return {
    guard: box(has("guardrail"), "on", steps.get("guardrail")?.detail),
    blocked: box(status("guardrail") === "blocked", "stop", steps.get("guardrail")?.detail),
    faqExact: box(has("faq_exact")),
    faqExactHit: box(exactHit, "answer", status("faq_exact_rewritten") === "hit" ? "sau khi viết lại câu hỏi" : undefined),
    greeting: box(pastExact),
    greetingHit: box(has("greeting"), "answer"),
    understand: box(has("understand"), "on", understandDetail(steps.get("understand"), trace)),
    condense: has("condense")
      ? { state: "on", detail: steps.get("condense")?.detail }
      : { state: "off", detail: reachedRouter ? "Câu đầu tiên: bỏ qua" : undefined },
    router: box(reachedRouter, "on", routerNotes.join(" · ") || undefined),
    outOfScope: box(status("out_of_scope") === "hit", "stop"),
    clarifyShort: box(status("clarify") === "hit" && !clarifyAfterSearch, "stop"),
    ragLane: has("faq_semantic") || has("retrieve") || has("embed"),
    faqSemantic: box(has("faq_semantic"), "on", steps.get("faq_semantic")?.detail),
    faqSemanticHit: box(status("faq_semantic") === "hit", "answer"),
    retrieve: box(has("retrieve"), "on", steps.get("retrieve")?.detail),
    agentLane: has("agent") || escalated,
    login: box(has("agent") || escalated, "on", agentStatus === "skip" ? "Khách: chuyển sang RAG" : "Đã đăng nhập"),
    agent: {
      ...box(agentRan, agentStatus === "fail" ? "fail" : "on", agentStep?.detail),
      iterations: agentRan
        ? trace.toolCalls.map((call) => ({
            name: call.name,
            args: formatArgs(call.arguments),
            result: call.resultSummary?.slice(0, 140),
          }))
        : [],
    },
    agentToRag: !escalated && (agentStatus === "skip" || agentStatus === "fail"),
    ragToAgent: escalated,
    evidence: box(
      evidenceChecked,
      "on",
      [
        retrieveStatus === "hit" || agentStatus === "hit" ? "Đủ" : evidenceChecked ? "Chưa đủ" : undefined,
        verify ? `Kiểm tra trích dẫn: ${verify}` : undefined,
      ]
        .filter(Boolean)
        .join(" · ") || undefined
    ),
    answered: box(
      (evidenceChecked || documentRequest) && answered,
      "answer",
      documentRequest ? `Chỉ xin tài liệu: ${steps.get("document_request")?.detail ?? ""}` : sources
    ),
    notAnswered: box(
      evidenceChecked && !answered,
      "stop",
      clarifyAfterSearch ? "Hỏi lại: câu chưa rõ" : notAnsweredReason
    ),
    latencyMs: trace.latencyMs,
  };
}
