"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Loader2, Maximize2, Workflow } from "lucide-react";
import { buildFlowChart, type AgentIteration, type ChartState, type FlowChart } from "@/lib/chatFlowGraph";
import type { TurnTrace } from "@/types/chat";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface TracedTurn {
  /** The assistant message the trace belongs to. */
  id: string;
  question?: string;
  trace: TurnTrace;
}

interface ChatFlowGraphProps {
  /** Answers of this conversation that carry a trace, oldest first. */
  turns: TracedTurn[];
  isGenerating?: boolean;
  className?: string;
}

// --- graph layout (viewBox 300 × 540) -----------------------------------------------------------

type NodeId =
  | "question"
  | "guard"
  | "faq"
  | "greet"
  | "rewrite"
  | "router"
  | "faqSem"
  | "rag"
  | "agent"
  | "toolSearch"
  | "toolSection"
  | "toolMeta"
  | "verify"
  | "answer"
  | "stop";

interface GraphNode {
  id: NodeId;
  label: string;
  x: number;
  y: number;
  /** Pill width; tools are circles. */
  w: number;
  tool?: boolean;
  state: ChartState;
  /** Shown in the detail box when the node is selected. */
  title: string;
  detail?: string;
  iterations?: AgentIteration[];
}

interface GraphEdge {
  from: NodeId;
  to: NodeId;
  on: boolean;
  /** Fallback edge (agent → RAG). */
  warn?: boolean;
  /** Draw both ways (agent ⇄ tool). */
  both?: boolean;
  /** Early exit: routed down the left margin to an outcome node. */
  exit?: boolean;
}

const H = 26; // pill height
const TOOL_R = 15;
const MARGIN_X = 10;

const TOOL_NAMES: Record<string, NodeId> = {
  search_documents: "toolSearch",
  get_document_section: "toolSection",
  get_document_metadata: "toolMeta",
};

const on = (state: ChartState) => state !== "off";

function buildGraph(chart: FlowChart, question?: string): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const used = new Map<NodeId, number>();
  for (const call of chart.agent.iterations) {
    const id = TOOL_NAMES[call.name];
    if (id) used.set(id, (used.get(id) ?? 0) + 1);
  }
  const toolState = (id: NodeId): ChartState => (used.has(id) ? "on" : "off");
  const toolDetail = (id: NodeId) => (used.has(id) ? `Được gọi ${used.get(id)} lần trong lượt này` : "Không được gọi");

  const earlyAnswer = chart.faqExactHit.state === "answer" || chart.greetingHit.state === "answer" || chart.faqSemanticHit.state === "answer";
  const answerState: ChartState = chart.answered.state === "answer" || earlyAnswer ? "answer" : "off";
  const stopBox = [chart.blocked, chart.outOfScope, chart.clarifyShort, chart.notAnswered].find((b) => on(b.state));
  const stopLabel =
    chart.blocked.state !== "off"
      ? "Chặn"
      : chart.outOfScope.state !== "off"
        ? "Từ chối"
        : chart.clarifyShort.state !== "off" || chart.notAnswered.detail?.startsWith("Hỏi lại")
          ? "Hỏi lại"
          : chart.notAnswered.state !== "off"
            ? "Chuyển cán bộ"
            : "Dừng";

  const answerDetail =
    chart.faqExactHit.state === "answer"
      ? `Trả lời nguyên văn FAQ${chart.faqExactHit.detail ? ` (${chart.faqExactHit.detail})` : ""}`
      : chart.greetingHit.state === "answer"
        ? "Trả lời giới thiệu Ebot"
        : chart.faqSemanticHit.state === "answer"
          ? "Trả lời bằng FAQ gần nghĩa đã được LLM xác nhận"
          : chart.answered.detail
            ? `Câu trả lời kèm ${chart.answered.detail}`
            : undefined;

  const nodes: GraphNode[] = [
    { id: "question", label: "Câu hỏi", x: 150, y: 24, w: 84, state: "on", title: "Câu hỏi của sinh viên", detail: question },
    { id: "guard", label: "An toàn", x: 150, y: 76, w: 84, state: chart.guard.state === "off" && chart.blocked.state !== "off" ? "stop" : chart.guard.state, title: "Kiểm tra an toàn & che PII", detail: chart.blocked.detail ?? chart.guard.detail ?? "Chặn prompt injection, che thông tin cá nhân trước khi gửi mô hình" },
    { id: "faq", label: "FAQ khớp", x: 150, y: 128, w: 84, state: chart.faqExactHit.state === "answer" ? "answer" : chart.faqExact.state, title: "FAQ khớp chính xác", detail: chart.faqExactHit.state === "answer" ? "Khớp một FAQ đã xuất bản" : on(chart.faqExact.state) ? "Không khớp FAQ nào" : undefined },
    { id: "greet", label: "Chào hỏi", x: 150, y: 180, w: 84, state: chart.greetingHit.state === "answer" ? "answer" : chart.greeting.state, title: "Lời chào / giới thiệu", detail: chart.greetingHit.state === "answer" ? "Là lời chào: trả lời giới thiệu Ebot" : on(chart.greeting.state) ? "Không phải lời chào" : undefined },
    chart.understand.state !== "off"
      ? { id: "rewrite", label: "Ý định", x: 150, y: 232, w: 84, state: chart.understand.state, title: "Hiểu ý định (chạy thử: chưa đổi cách trả lời)", detail: chart.understand.detail }
      : { id: "rewrite", label: "Viết lại", x: 150, y: 232, w: 84, state: chart.condense.state, title: "Viết lại câu hỏi nối tiếp", detail: chart.condense.detail },
    { id: "router", label: "Router", x: 150, y: 288, w: 84, state: chart.router.state, title: "Router phân loại câu hỏi", detail: chart.router.detail },
    { id: "faqSem", label: "FAQ gần nghĩa", x: 72, y: 352, w: 100, state: chart.faqSemanticHit.state === "answer" ? "answer" : chart.faqSemantic.state, title: "FAQ gần nghĩa (LLM xác nhận)", detail: chart.faqSemantic.detail },
    { id: "agent", label: "Agent", x: 196, y: 352, w: 72, state: chart.agent.state, title: "Agent ReAct (suy nghĩ → gọi công cụ → quan sát)", detail: chart.agent.detail ?? chart.login.detail, iterations: chart.agent.iterations },
    { id: "toolSearch", label: "tìm", x: 272, y: 306, w: TOOL_R * 2, tool: true, state: toolState("toolSearch"), title: "Công cụ search_documents", detail: toolDetail("toolSearch") },
    { id: "toolSection", label: "đọc", x: 272, y: 352, w: TOOL_R * 2, tool: true, state: toolState("toolSection"), title: "Công cụ get_document_section", detail: toolDetail("toolSection") },
    { id: "toolMeta", label: "meta", x: 272, y: 398, w: TOOL_R * 2, tool: true, state: toolState("toolMeta"), title: "Công cụ get_document_metadata", detail: toolDetail("toolMeta") },
    { id: "rag", label: "RAG", x: 72, y: 410, w: 100, state: chart.retrieve.state, title: "Tìm tài liệu (pgvector) & LLM viết câu trả lời", detail: chart.retrieve.detail },
    { id: "verify", label: "Kiểm chứng", x: 150, y: 464, w: 96, state: chart.evidence.state, title: "Kiểm tra đủ căn cứ và trích dẫn", detail: chart.evidence.detail },
    { id: "answer", label: "Trả lời", x: 96, y: 516, w: 84, state: answerState, title: "Kết quả: trả lời", detail: answerDetail },
    { id: "stop", label: stopLabel, x: 206, y: 516, w: 96, state: stopBox ? "stop" : "off", title: `Kết quả: ${stopLabel.toLowerCase()}`, detail: stopBox?.detail },
  ];

  const agentOk = on(chart.agent.state) && chart.agent.state !== "fail";
  const edges: GraphEdge[] = [
    { from: "question", to: "guard", on: true },
    { from: "guard", to: "faq", on: on(chart.faqExact.state) },
    { from: "faq", to: "greet", on: on(chart.greeting.state) },
    { from: "greet", to: "rewrite", on: on(chart.router.state) },
    { from: "rewrite", to: "router", on: on(chart.router.state) },
    { from: "router", to: "faqSem", on: chart.ragLane && !chart.agentToRag },
    { from: "router", to: "agent", on: chart.agentLane && !chart.ragToAgent },
    { from: "agent", to: "faqSem", on: chart.agentToRag, warn: true },
    { from: "rag", to: "agent", on: chart.ragToAgent, warn: true },
    { from: "agent", to: "toolSearch", on: used.has("toolSearch"), both: true },
    { from: "agent", to: "toolSection", on: used.has("toolSection"), both: true },
    { from: "agent", to: "toolMeta", on: used.has("toolMeta"), both: true },
    { from: "faqSem", to: "rag", on: on(chart.retrieve.state) },
    { from: "rag", to: "verify", on: on(chart.retrieve.state) },
    { from: "agent", to: "verify", on: agentOk },
    { from: "verify", to: "answer", on: chart.answered.state === "answer" },
    { from: "verify", to: "stop", on: on(chart.notAnswered.state) },
  ];

  // Early exits are drawn only when this answer took them.
  const exits: [boolean, NodeId, NodeId][] = [
    [on(chart.blocked.state), "guard", "stop"],
    [chart.faqExactHit.state === "answer", "faq", "answer"],
    [chart.greetingHit.state === "answer", "greet", "answer"],
    [on(chart.outOfScope.state) || on(chart.clarifyShort.state), "router", "stop"],
    [chart.faqSemanticHit.state === "answer", "faqSem", "answer"],
  ];
  for (const [taken, from, to] of exits) if (taken) edges.push({ from, to, on: true, exit: true });

  return { nodes, edges };
}

// --- drawing ------------------------------------------------------------------------------------

const NODE_FILL: Record<ChartState, string> = {
  on: "fill-[#0866F5] stroke-[#0866F5]",
  answer: "fill-emerald-500 stroke-emerald-500",
  stop: "fill-amber-500 stroke-amber-500",
  fail: "fill-red-500 stroke-red-500",
  off: "fill-white stroke-slate-300 dark:fill-[#0A1730] dark:stroke-slate-600",
};

const NODE_TEXT: Record<ChartState, string> = {
  on: "fill-white",
  answer: "fill-white",
  stop: "fill-white",
  fail: "fill-white",
  off: "fill-slate-400 dark:fill-slate-500",
};

const STATE_NAME: Record<ChartState, string> = {
  on: "đã đi qua",
  answer: "trả lời tại đây",
  stop: "dừng tại đây",
  fail: "lỗi, chuyển sang RAG",
  off: "không đi qua",
};

/** Point on the border of a node, heading toward (tx, ty). */
function anchor(node: GraphNode, tx: number, ty: number): [number, number] {
  const dx = tx - node.x;
  const dy = ty - node.y;
  if (node.tool) {
    const len = Math.hypot(dx, dy) || 1;
    return [node.x + (dx / len) * (TOOL_R + 1), node.y + (dy / len) * (TOOL_R + 1)];
  }
  const hw = node.w / 2 + 1;
  const hh = H / 2 + 1;
  const scale = Math.min(dx === 0 ? Infinity : hw / Math.abs(dx), dy === 0 ? Infinity : hh / Math.abs(dy));
  return [node.x + dx * scale, node.y + dy * scale];
}

function edgePath(edge: GraphEdge, byId: Map<NodeId, GraphNode>): string {
  const a = byId.get(edge.from)!;
  const b = byId.get(edge.to)!;
  if (edge.exit) {
    // Out of the node's left side, down the margin, into the outcome from the left.
    const sx = a.x - a.w / 2;
    const ex = b.x - b.w / 2;
    return `M ${sx} ${a.y} C ${MARGIN_X} ${a.y}, ${MARGIN_X} ${a.y}, ${MARGIN_X} ${a.y + 30} L ${MARGIN_X} ${b.y - 20} C ${MARGIN_X} ${b.y}, ${MARGIN_X} ${b.y}, ${ex} ${b.y}`;
  }
  const [x1, y1] = anchor(a, b.x, b.y);
  const [x2, y2] = anchor(b, a.x, a.y);
  if (!edge.both && Math.abs(y2 - y1) > 20 && Math.abs(x2 - x1) > 20) {
    // Fan-out / merge: a smooth vertical S-curve.
    const my = (y1 + y2) / 2;
    const [sx, sy] = [a.x, y1 > a.y ? a.y + H / 2 : a.y - H / 2];
    const [ex, ey] = [b.x, y2 > b.y ? b.y + H / 2 : b.y - H / 2];
    return `M ${sx} ${sy} C ${sx} ${my}, ${ex} ${my}, ${ex} ${ey}`;
  }
  return `M ${x1} ${y1} L ${x2} ${y2}`;
}

function GraphSvg({
  nodes,
  edges,
  selected,
  onSelect,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: NodeId | null;
  onSelect: (id: NodeId) => void;
}) {
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  // Inactive edges first so the lit path is drawn on top.
  const ordered = [...edges].sort((a, b) => Number(a.on) - Number(b.on));
  return (
    <svg viewBox="0 0 300 540" className="w-full h-auto select-none" role="group" aria-label="Đồ thị luồng xử lý">
      <defs>
        <marker id="flow-arrow-on" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L8,4 L0,8 z" className="fill-[#0866F5]" />
        </marker>
        <marker id="flow-arrow-warn" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L8,4 L0,8 z" className="fill-amber-500" />
        </marker>
        <marker id="flow-arrow-off" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L8,4 L0,8 z" className="fill-slate-300 dark:fill-slate-600" />
        </marker>
        <style>{`
          .flow-live { stroke-dasharray: 5 4; animation: flow-dash 1s linear infinite; }
          @keyframes flow-dash { to { stroke-dashoffset: -9; } }
          @media (prefers-reduced-motion: reduce) { .flow-live { animation: none; stroke-dasharray: none; } }
        `}</style>
      </defs>

      {ordered.map((edge) => {
        const marker = edge.on ? (edge.warn ? "flow-arrow-warn" : "flow-arrow-on") : "flow-arrow-off";
        return (
          <path
            key={`${edge.from}-${edge.to}-${edge.exit ? "x" : ""}`}
            d={edgePath(edge, byId)}
            fill="none"
            strokeWidth={edge.on ? 2 : 1.2}
            className={cn(
              edge.on
                ? edge.warn
                  ? "stroke-amber-500 flow-live"
                  : "stroke-[#0866F5] flow-live"
                : "stroke-slate-200 dark:stroke-slate-700",
              !edge.on && edge.warn && "[stroke-dasharray:3_3]"
            )}
            markerEnd={`url(#${marker})`}
            markerStart={edge.both ? `url(#${marker})` : undefined}
          />
        );
      })}

      {nodes.map((node) => {
        const isSelected = node.id === selected;
        return (
          <g
            key={node.id}
            role="button"
            tabIndex={0}
            aria-label={`${node.title}: ${STATE_NAME[node.state]}`}
            aria-pressed={isSelected}
            onClick={() => onSelect(node.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(node.id);
              }
            }}
            className="cursor-pointer outline-none [&:focus-visible>.flow-ring]:opacity-100"
          >
            <title>{`${node.title} (${STATE_NAME[node.state]})`}</title>
            {node.tool ? (
              <>
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={TOOL_R + 4}
                  className={cn("flow-ring fill-none stroke-[#0866F5]/40", isSelected ? "opacity-100" : "opacity-0")}
                  strokeWidth={2}
                />
                <circle cx={node.x} cy={node.y} r={TOOL_R} strokeWidth={1.5} className={cn(NODE_FILL[node.state], node.state === "off" && "[stroke-dasharray:3_2]")} />
              </>
            ) : (
              <>
                <rect
                  x={node.x - node.w / 2 - 4}
                  y={node.y - H / 2 - 4}
                  width={node.w + 8}
                  height={H + 8}
                  rx={(H + 8) / 2}
                  className={cn("flow-ring fill-none stroke-[#0866F5]/40", isSelected ? "opacity-100" : "opacity-0")}
                  strokeWidth={2}
                />
                <rect
                  x={node.x - node.w / 2}
                  y={node.y - H / 2}
                  width={node.w}
                  height={H}
                  rx={node.id === "router" || node.id === "verify" ? 6 : H / 2}
                  strokeWidth={1.5}
                  className={cn(NODE_FILL[node.state], node.state === "off" && "[stroke-dasharray:4_3]")}
                />
              </>
            )}
            <text
              x={node.x}
              y={node.y}
              textAnchor="middle"
              dominantBaseline="central"
              className={cn("text-[11px] font-semibold", NODE_TEXT[node.state])}
            >
              {node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function NodeDetail({ node }: { node: GraphNode }) {
  return (
    <div className="rounded-xl border border-[#E3ECF8] dark:border-[#1E3250] bg-[#F8FAFD] dark:bg-[#0E1B33] px-3 py-2">
      <p className="text-xs font-bold text-[#07164F] dark:text-white">
        {node.title}
        <span className="ml-1.5 font-normal text-[11px] text-slate-500 dark:text-slate-400">· {STATE_NAME[node.state]}</span>
      </p>
      {node.detail && (
        <p className="mt-0.5 text-[11px] leading-snug text-[#64748B] dark:text-[#94A3B8] break-words">{node.detail}</p>
      )}
      {node.iterations && node.iterations.length > 0 && (
        <ol className="mt-1.5 space-y-1">
          {node.iterations.map((step, i) => (
            <li key={`${step.name}-${i}`} className="text-[11px] leading-snug text-[#07164F] dark:text-slate-200">
              <span className="font-semibold">Vòng {i + 1}:</span>{" "}
              <span className="font-mono text-[10.5px] break-words">
                {step.name}
                {step.args ? `(${step.args})` : ""}
              </span>
              {step.result && (
                <span className="block text-[10.5px] text-slate-500 dark:text-slate-400 line-clamp-2">
                  quan sát: {step.result}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Legend() {
  const items: [ChartState, string][] = [
    ["on", "Đã đi qua"],
    ["answer", "Trả lời"],
    ["stop", "Dừng"],
    ["fail", "Lỗi"],
    ["off", "Không đi qua"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-2.5 gap-y-1">
      {items.map(([state, label]) => (
        <li key={state} className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
          <svg viewBox="0 0 10 10" className="w-2.5 h-2.5" aria-hidden="true">
            <circle cx="5" cy="5" r="4" strokeWidth="1.5" className={NODE_FILL[state]} />
          </svg>
          {label}
        </li>
      ))}
    </ul>
  );
}

/** The node worth showing first: the agent when it ran, otherwise where the answer ended. */
function defaultSelection(nodes: GraphNode[]): NodeId {
  const agent = nodes.find((n) => n.id === "agent");
  if (agent && agent.state !== "off") return "agent";
  return nodes.find((n) => n.state === "answer" || n.state === "stop")?.id ?? "question";
}

const seconds = (ms: number) => `${(ms / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} s`;

/**
 * Admin chat only: a node graph of how the chatbot handled one answer (guardrail → FAQ → router →
 * RAG or the agent with its tools → evidence check → outcome), this answer's path lit. Click a
 * node for its details. Drawn from the steps the API reported; answers loaded from history carry
 * no trace.
 */
export function ChatFlowGraph({ turns, isGenerating = false, className }: ChatFlowGraphProps) {
  const [open, setOpen] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [index, setIndex] = useState(turns.length - 1);
  const [selected, setSelected] = useState<NodeId | null>(null);

  // A new answer moves the view to it.
  useEffect(() => {
    setIndex(turns.length - 1);
  }, [turns.length]);

  const turn = index >= 0 ? turns[index] : undefined;
  const chart = useMemo(() => (turn ? buildFlowChart(turn.trace) : null), [turn]);
  const graph = useMemo(() => (chart ? buildGraph(chart, turn?.question) : null), [chart, turn?.question]);

  useEffect(() => {
    setSelected(graph ? defaultSelection(graph.nodes) : null);
  }, [graph]);

  const selectedNode = graph?.nodes.find((n) => n.id === selected);

  const pager =
    turns.length > 1 ? (
      <div className="flex items-center">
        <button
          type="button"
          onClick={() => setIndex((value) => Math.max(0, value - 1))}
          disabled={index <= 0}
          aria-label="Câu trả lời trước"
          className="p-0.5 rounded text-slate-500 hover:text-[#0866F5] disabled:opacity-30 cursor-pointer disabled:cursor-default"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
          {index + 1}/{turns.length}
        </span>
        <button
          type="button"
          onClick={() => setIndex((value) => Math.min(turns.length - 1, value + 1))}
          disabled={index >= turns.length - 1}
          aria-label="Câu trả lời sau"
          className="p-0.5 rounded text-slate-500 hover:text-[#0866F5] disabled:opacity-30 cursor-pointer disabled:cursor-default"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    ) : null;

  const body = (large: boolean) =>
    graph && (
      <div className={cn("space-y-2.5", large && "space-y-3")}>
        {turn?.question && (
          <p className={cn("text-[#07164F] dark:text-slate-200 line-clamp-2", large ? "text-sm" : "text-[11px]")}>
            “{turn.question}”
          </p>
        )}
        <Legend />
        <div className={cn(large && "mx-auto max-w-md")}>
          <GraphSvg nodes={graph.nodes} edges={graph.edges} selected={selected} onSelect={setSelected} />
        </div>
        {selectedNode && <NodeDetail node={selectedNode} />}
      </div>
    );

  return (
    <section
      aria-label="Luồng xử lý của agent"
      className={cn(
        "rounded-2xl border border-[#E3ECF8] dark:border-[#1E3250] bg-white dark:bg-[#0A1730] shadow-2xs",
        className
      )}
    >
      <header className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
        >
          <span className="flex items-center justify-center w-6 h-6 rounded-lg bg-[#EBF3FE] dark:bg-[#122A4E] text-[#0866F5] dark:text-[#3B82F6] shrink-0">
            <Workflow className="w-3.5 h-3.5" />
          </span>
          <span className="text-sm font-bold text-[#07164F] dark:text-white truncate">Luồng xử lý</span>
          <ChevronDown
            className={cn("w-4 h-4 text-slate-400 shrink-0 transition-transform", open ? "" : "-rotate-90")}
          />
        </button>
        <div className="flex items-center gap-1 shrink-0">
          {chart?.latencyMs !== undefined && (
            <span
              className="px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              title="Tổng thời gian gọi mô hình của lượt này"
            >
              {seconds(chart.latencyMs)}
            </span>
          )}
          {pager}
          {graph && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-label="Phóng to đồ thị"
              title="Phóng to đồ thị"
              className="p-1 rounded text-slate-500 hover:text-[#0866F5] cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {open && (
        <div className="px-3.5 pb-3.5 border-t border-[#EEF3FA] dark:border-[#16294A]">
          {isGenerating && (
            <p
              role="status"
              className="flex items-center gap-1.5 pt-3 text-[11px] font-semibold text-[#0866F5] dark:text-[#3B82F6]"
            >
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Đang xử lý câu hỏi mới…
            </p>
          )}
          {!graph ? (
            <p className="pt-3 text-[11px] leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              Gửi một câu hỏi để xem chatbot đi qua những node nào. Câu trả lời tải lại từ lịch sử chưa lưu luồng xử
              lý.
            </p>
          ) : (
            <div className={cn("pt-3 transition-opacity", isGenerating && "opacity-50")}>{body(false)}</div>
          )}
        </div>
      )}

      {graph && (
        <Dialog open={expanded} onOpenChange={setExpanded}>
          <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
            <DialogTitle>Luồng xử lý của chatbot</DialogTitle>
            <DialogDescription>
              Các node và cạnh tô màu là đường câu trả lời này thật sự đi qua. Bấm vào một node để xem chi tiết.
            </DialogDescription>
            {pager && <div className="flex justify-end">{pager}</div>}
            {body(true)}
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
